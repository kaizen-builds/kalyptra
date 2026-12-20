// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "./interfaces/IERC7984.sol";

/// @title KalyptraYieldGate
/// @notice A catalogue of confidential yield vaults on cUSDC. Each vault has
///         public terms (simulated APY, risk tier, lock, fees, who may enter)
///         and a hidden strategy, published only as a commitment (a hash).
///         Each depositor's position is encrypted. Only the depositor and the
///         vault's named auditor can decrypt it.
/// @dev TESTNET MOCK. The strategy does not invest anywhere: yield is
///      simulated at the vault's stated APY and paid from a reserve the
///      curator funds up front. If the reserve can't cover a payout's yield,
///      the depositor gets their principal back and 0 yield, never part.
///
///      Trust model, kept close to Zama's Confidential Vault design:
///      - The curator can pause NEW deposits and edit the allowlist. The
///        curator can never block an exit, move a position or decrypt one.
///      - Terms (APY, fees, lock, auditor, strategy commitment) are fixed
///        at creation. There is no upgrade path: ACL grants are permanent.
///      - The auditor is named before anyone deposits and is shown at the
///        gate, so every depositor knows who else can read their position.
contract KalyptraYieldGate is ZamaBscConfig {
    IERC7984 public immutable token;

    uint16 public constant MAX_APY_BPS = 5_000; // 50%: it's a simulation, keep it bounded
    uint16 public constant MAX_FEE_BPS = 1_000; // 10%
    uint32 public constant MAX_LOCK = 365 days;
    /// @dev Positions are capped so the encrypted yield maths can't overflow
    ///      euint64: 1,000,000 cUSDC x 50% x 1 year stays far below 2^64.
    uint64 public constant MAX_POSITION = 1_000_000 * 1e6;
    uint64 private constant YEAR = 365 days;
    uint64 private constant PPM = 1_000_000;

    enum Risk {
        Low,
        Medium,
        High
    }

    struct Terms {
        string name;
        uint16 apyBps; // simulated, public
        Risk risk;
        uint32 lockSeconds; // from each deposit
        uint16 entryFeeBps;
        uint16 exitFeeBps;
        bool gated; // true: allowlist only
        address auditor; // may be zero: then nobody but the depositor reads positions
        bytes32 strategyCommitment; // keccak256 of the hidden composition document
        uint64 minTicket; // smallest deposit, in base units; checked on the encrypted amount (0: no minimum)
    }

    struct VaultInfo {
        Terms terms;
        address curator;
        bool paused;
        uint32 depositors; // public count, not amounts
    }

    VaultInfo[] private _vaults;
    mapping(uint256 => mapping(address => bool)) public isEligible;
    mapping(uint256 => mapping(address => euint64)) private _position;
    mapping(uint256 => mapping(address => uint64)) public lastDepositAt;
    /// @notice Encrypted yes/no of your last deposit's minimum-ticket check. Only you can decrypt it.
    mapping(uint256 => mapping(address => ebool)) public lastTicketOk;
    mapping(uint256 => euint64) private _reserve;
    mapping(uint256 => euint64) private _fees;

    event VaultCreated(uint256 indexed vaultId, address indexed curator, string name, bytes32 strategyCommitment);
    event EligibilitySet(uint256 indexed vaultId, address indexed account, bool eligible);
    event Paused(uint256 indexed vaultId, bool paused);
    event Deposited(uint256 indexed vaultId, address indexed account);
    event Exited(uint256 indexed vaultId, address indexed account);
    event ReserveFunded(uint256 indexed vaultId);
    event FeesCollected(uint256 indexed vaultId);

    error ZeroAddress();
    error UnknownVault(uint256 vaultId);
    error NotCurator();
    error BadTerms();
    error VaultPaused(uint256 vaultId);
    error NotEligible(uint256 vaultId, address account);
    error Locked(uint64 until);
    error NoPosition();

    constructor(IERC7984 token_) {
        if (address(token_) == address(0)) revert ZeroAddress();
        token = token_;
    }

    // ------------------------------------------------------------ curator

    function createVault(Terms calldata t) external returns (uint256 vaultId) {
        if (
            t.apyBps > MAX_APY_BPS ||
            t.entryFeeBps > MAX_FEE_BPS ||
            t.exitFeeBps > MAX_FEE_BPS ||
            t.lockSeconds > MAX_LOCK ||
            bytes(t.name).length == 0 ||
            bytes(t.name).length > 40 ||
            t.strategyCommitment == bytes32(0) ||
            t.minTicket > MAX_POSITION
        ) revert BadTerms();
        vaultId = _vaults.length;
        _vaults.push();
        VaultInfo storage v = _vaults[vaultId];
        v.terms = t;
        v.curator = msg.sender;
        _setReserve(vaultId, _zero());
        _setFees(vaultId, _zero());
        emit VaultCreated(vaultId, msg.sender, t.name, t.strategyCommitment);
    }

    function setEligible(uint256 vaultId, address[] calldata accounts, bool eligible) external {
        _onlyCurator(vaultId);
        for (uint256 i = 0; i < accounts.length; i++) {
            isEligible[vaultId][accounts[i]] = eligible;
            emit EligibilitySet(vaultId, accounts[i], eligible);
        }
    }

    /// @notice Pause or resume NEW deposits. Exits are never paused.
    function setPaused(uint256 vaultId, bool paused) external {
        _onlyCurator(vaultId);
        _vaults[vaultId].paused = paused;
        emit Paused(vaultId, paused);
    }

    /// @notice Curator tops up the reserve that pays simulated yield.
    /// @dev Needs this contract as operator on the token, like deposit.
    function fundReserve(uint256 vaultId, externalEuint64 encryptedAmount, bytes calldata inputProof) external {
        _onlyCurator(vaultId);
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(token));
        euint64 moved = token.confidentialTransferFrom(msg.sender, address(this), amount);
        _setReserve(vaultId, FHE.add(_reserve[vaultId], moved));
        emit ReserveFunded(vaultId);
    }

    /// @notice Curator takes the fees collected so far.
    function collectFees(uint256 vaultId) external {
        _onlyCurator(vaultId);
        euint64 f = _fees[vaultId];
        FHE.allowTransient(f, address(token));
        euint64 moved = token.confidentialTransfer(msg.sender, f);
        _setFees(vaultId, FHE.sub(f, moved));
        emit FeesCollected(vaultId);
    }

    // --------------------------------------------------------- depositor

    /// @notice Enter a vault. Gate checks are public and run first: unknown
    ///         vault, paused, not on the allowlist. Then the encrypted amount
    ///         moves in, the entry fee comes off, and the rest is your
    ///         position. Each deposit restarts your lock.
    /// @dev A deposit that would take the position above MAX_POSITION moves
    ///      0. The token itself moves 0 if your balance is short. Decrypt
    ///      your position afterwards to confirm.
    function deposit(uint256 vaultId, externalEuint64 encryptedAmount, bytes calldata inputProof) external {
        VaultInfo storage v = _vault(vaultId);
        if (v.paused) revert VaultPaused(vaultId);
        if (v.terms.gated && !isEligible[vaultId][msg.sender]) revert NotEligible(vaultId, msg.sender);

        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        euint64 pos = _positionOrZero(vaultId, msg.sender);
        euint64 cap = FHE.asEuint64(MAX_POSITION);
        // Clamp first so the add below can't overflow.
        euint64 a = FHE.select(FHE.le(amount, cap), amount, _zero());
        a = FHE.select(FHE.le(FHE.add(pos, a), cap), a, _zero());

        FHE.allowTransient(a, address(token));
        euint64 moved = token.confidentialTransferFrom(msg.sender, address(this), a);

        moved = _ticketCheck(vaultId, v.terms.minTicket, moved);
        euint64 fee = FHE.div(FHE.mul(moved, uint64(v.terms.entryFeeBps)), 10_000);
        _addFees(vaultId, fee);
        if (!FHE.isInitialized(_position[vaultId][msg.sender])) v.depositors += 1;
        _setPosition(vaultId, msg.sender, FHE.add(pos, FHE.sub(moved, fee)));
        lastDepositAt[vaultId][msg.sender] = uint64(block.timestamp);
        emit Deposited(vaultId, msg.sender);
    }

    /// @dev The minimum-ticket gate. The amount is encrypted, so the check
    ///      can't revert without leaking it. Under the minimum, the vault
    ///      sends the whole amount straight back and keeps 0. The yes/no is
    ///      stored as an ebool only the depositor can decrypt: their proof of
    ///      why the deposit did or didn't count. Nobody else learns it, and
    ///      the depositor count moves either way.
    function _ticketCheck(uint256 vaultId, uint64 minTicket, euint64 moved) private returns (euint64 kept) {
        ebool ok = FHE.ge(moved, minTicket);
        euint64 refund = FHE.select(ok, _zero(), moved);
        FHE.allowTransient(refund, address(token));
        token.confidentialTransfer(msg.sender, refund);
        kept = FHE.select(ok, moved, _zero());
        FHE.allowThis(ok);
        FHE.allow(ok, msg.sender);
        lastTicketOk[vaultId][msg.sender] = ok;
    }

    /// @notice Leave a vault with your whole position, its simulated yield
    ///         and minus the exit fee. Never paused. Locked until
    ///         lastDepositAt + lockSeconds.
    /// @dev Yield accrues at apyBps from the last deposit, capped at one
    ///      year, and is paid only if the vault's reserve covers it (else 0).
    ///      If the token moves less than the payout, the position stays.
    function exit(uint256 vaultId) external {
        VaultInfo storage v = _vault(vaultId);
        if (!FHE.isInitialized(_position[vaultId][msg.sender])) revert NoPosition();
        uint64 since = lastDepositAt[vaultId][msg.sender];
        uint64 until = since + v.terms.lockSeconds;
        if (block.timestamp < until) revert Locked(until);

        euint64 pos = _position[vaultId][msg.sender];
        (euint64 payout, euint64 yieldPaid, euint64 fee) = _quote(vaultId, pos, since);
        FHE.allowTransient(payout, address(token));
        euint64 moved = token.confidentialTransfer(msg.sender, payout);
        _settleExit(vaultId, FHE.eq(moved, payout), pos, yieldPaid, fee);
        emit Exited(vaultId, msg.sender);
    }

    // -------------------------------------------------------------- views

    function vaultCount() external view returns (uint256) {
        return _vaults.length;
    }

    function getVault(uint256 vaultId) external view returns (VaultInfo memory) {
        return _vault(vaultId);
    }

    /// @notice Encrypted position handle. Readable by the depositor and the
    ///         vault's auditor only.
    function positionOf(uint256 vaultId, address account) external view returns (euint64) {
        return _position[vaultId][account];
    }

    /// @notice Encrypted reserve and fees. Readable by the curator only.
    function reserveOf(uint256 vaultId) external view returns (euint64) {
        return _reserve[vaultId];
    }

    function feesOf(uint256 vaultId) external view returns (euint64) {
        return _fees[vaultId];
    }

    function unlockAt(uint256 vaultId, address account) external view returns (uint64) {
        return lastDepositAt[vaultId][account] + _vault(vaultId).terms.lockSeconds;
    }

    // ----------------------------------------------------------- internal

    /// @dev Payout = position + simulated yield (only if the reserve covers
    ///      it) - exit fee. Yield accrues from the last deposit, at most a year.
    function _quote(
        uint256 vaultId,
        euint64 pos,
        uint64 since
    ) internal returns (euint64 payout, euint64 yieldPaid, euint64 fee) {
        Terms storage t = _vaults[vaultId].terms;
        uint64 elapsed = uint64(block.timestamp) - since;
        if (elapsed > YEAR) elapsed = YEAR;
        uint64 ratePpm = (uint64(t.apyBps) * 100 * elapsed) / YEAR; // <= 500,000
        euint64 yieldDue = FHE.div(FHE.mul(pos, ratePpm), PPM);
        yieldPaid = FHE.select(FHE.le(yieldDue, _reserve[vaultId]), yieldDue, _zero());
        euint64 gross = FHE.add(pos, yieldPaid);
        fee = FHE.div(FHE.mul(gross, uint64(t.exitFeeBps)), 10_000);
        payout = FHE.sub(gross, fee);
    }

    /// @dev Book the exit only if the token moved the full payout.
    function _settleExit(uint256 vaultId, ebool ok, euint64 pos, euint64 yieldPaid, euint64 fee) internal {
        euint64 reserve = _reserve[vaultId];
        _setReserve(vaultId, FHE.select(ok, FHE.sub(reserve, yieldPaid), reserve));
        _addFees(vaultId, FHE.select(ok, fee, _zero()));
        _setPosition(vaultId, msg.sender, FHE.select(ok, _zero(), pos));
    }

    function _vault(uint256 vaultId) internal view returns (VaultInfo storage) {
        if (vaultId >= _vaults.length) revert UnknownVault(vaultId);
        return _vaults[vaultId];
    }

    function _onlyCurator(uint256 vaultId) internal view {
        if (msg.sender != _vault(vaultId).curator) revert NotCurator();
    }

    function _zero() internal returns (euint64) {
        return FHE.asEuint64(0);
    }

    function _positionOrZero(uint256 vaultId, address account) internal returns (euint64) {
        euint64 p = _position[vaultId][account];
        return FHE.isInitialized(p) ? p : _zero();
    }

    function _setPosition(uint256 vaultId, address account, euint64 p) internal {
        _position[vaultId][account] = p;
        FHE.allowThis(p);
        FHE.allow(p, account);
        address auditor = _vaults[vaultId].terms.auditor;
        if (auditor != address(0)) FHE.allow(p, auditor);
    }

    function _setReserve(uint256 vaultId, euint64 r) internal {
        _reserve[vaultId] = r;
        FHE.allowThis(r);
        FHE.allow(r, _vaults[vaultId].curator);
    }

    function _addFees(uint256 vaultId, euint64 fee) internal {
        _setFees(vaultId, FHE.add(_fees[vaultId], fee));
    }

    function _setFees(uint256 vaultId, euint64 f) internal {
        _fees[vaultId] = f;
        FHE.allowThis(f);
        FHE.allow(f, _vaults[vaultId].curator);
    }
}
