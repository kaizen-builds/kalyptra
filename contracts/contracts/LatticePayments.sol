// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "./interfaces/IERC7984.sol";

/// @title LatticePayments
/// @notice Encrypted-USDC payroll, expiring claim links and yes/no
///         proof-of-funds on BNB Smart Chain testnet (97), built on Zama's
///         official ERC-7984 cUSDC wrapper. Private balance and private send
///         are plain ERC-7984 operations on that wrapper and need no
///         Lattice contract; this vault exists for the three features that
///         need a contract to own an encrypted handle:
///
///         1. Payroll — the employer pre-funds an encrypted vault balance
///            once, then pays a batch from it. No standing operator grant
///            over the employer's whole wallet balance.
///         2. Claim links — funds are escrowed under a secret hash with an
///            expiry; redemption is bound to a claimant address and/or an
///            ephemeral key from the link, so a mempool observer who sees
///            the secret cannot redirect the money.
///         3. Proof-of-funds — the vault computes `balance >= threshold`
///            under FHE and makes only that one bit publicly decryptable.
///            A separate contract cannot do this over the wallet balance:
///            it has no ACL access to the token's balance handle, and
///            delegated decryption is not delegated computation.
///
/// @dev FHE rules this contract is written around (see docs/ARCHITECTURE.md):
///      - ERC-7984 transfers silently move `min(requested, balance)`. Every
///        flow here either credits only the returned `moved` handle, or
///        guards with `FHE.select(FHE.le(amount, balance), amount, 0)` so a
///        shortfall pays exactly zero instead of a silent partial amount.
///      - Encrypted inputs are bound to (this contract, msg.sender) by the
///        input proof; a ciphertext made for the token cannot be replayed
///        here or by another sender.
///      - ACL grants are per-handle and permanent. After every state update
///        the new handle is re-granted to this contract and its owner.
///        Nothing here is ever made publicly decryptable except a proof's
///        single result bit.
///      - `setOperator` on the token is unlimited-amount until expiry.
///        Deposit/claim funding needs it; the app requests a short window
///        and says so in plain language.
///      - Amounts are euint64 base units (6 decimals: 1 USDC = 1_000_000).
///        Arithmetic wraps silently; balances are bounded by the wrapper's
///        total supply, far below 2^64, so overflow is not reachable with
///        the official token.
contract LatticePayments is ZamaBscConfig {
    /// @notice The confidential token this vault escrows (cUSDCMock on 97).
    IERC7984 public immutable token;

    /// @notice Hard cap on payroll batch size. FHE work per recipient is
    ///         several coprocessor ops; batches are bounded by the HCU
    ///         budget long before block gas. 20 is a conservative start —
    ///         benchmark on testnet before raising (docs/ARCHITECTURE.md).
    uint256 public constant MAX_PAYROLL_BATCH = 20;
    uint64 public constant MIN_PROOF_LOCK = 60;
    uint64 public constant MAX_PROOF_LOCK = 30 days;
    uint64 public constant MAX_CLAIM_TTL = 365 days;

    // ------------------------------------------------------------------
    // Vault balances (payroll funding + proof-of-funds escrow)
    // ------------------------------------------------------------------

    mapping(address account => euint64 balance) private _vaultBalance;
    /// @notice While `block.timestamp < lockedUntil[account]`, that account
    ///         cannot withdraw or run payroll. Set by createProof so a
    ///         proof attests to funds that provably stay put until expiry,
    ///         not just a snapshot that can move a block later.
    mapping(address account => uint64 lockedUntil) public lockedUntil;

    // ------------------------------------------------------------------
    // Payroll
    // ------------------------------------------------------------------

    /// @notice Replay protection: one payroll run id per employer, ever.
    ///         The app derives the id from the CSV contents + a nonce, so
    ///         re-submitting the same file cannot double-pay.
    mapping(address employer => mapping(bytes32 runId => bool used)) public payrollRunUsed;

    // ------------------------------------------------------------------
    // Claim links
    // ------------------------------------------------------------------

    struct Claim {
        address funder;
        /// @dev Zero = any claimant (bearer link). Prefer binding.
        address boundTo;
        /// @dev Zero = no signature check. Otherwise the link carries this
        ///      ephemeral private key and redemption must present its
        ///      signature over (claimId, claimant, chainid, this contract),
        ///      which makes a copied secret useless to a front-runner.
        address ephemeral;
        uint64 expiry;
        euint64 amount;
        bool claimed;
        bool refunded;
    }

    /// @dev Keyed by claimId = keccak256(abi.encodePacked(secret)). The
    ///      secret itself is generated client-side and travels only in the
    ///      link fragment; the chain sees its hash.
    mapping(bytes32 claimId => Claim claim) private _claims;

    // ------------------------------------------------------------------
    // Proof-of-funds
    // ------------------------------------------------------------------

    struct Proof {
        address holder;
        uint64 threshold;
        uint64 createdAt;
        uint64 expiresAt;
        ebool result;
        bool revealed;
        bool outcome;
    }

    mapping(uint256 proofId => Proof proof) private _proofs;
    uint256 public nextProofId;

    // ------------------------------------------------------------------
    // Events — addresses, ids and timing are public; amounts never appear.
    // ------------------------------------------------------------------

    event Deposited(address indexed account);
    event Withdrawn(address indexed account);
    event PayrollRun(address indexed employer, bytes32 indexed runId, uint256 recipientCount);
    event ClaimCreated(
        bytes32 indexed claimId,
        address indexed funder,
        address boundTo,
        uint64 expiry
    );
    event ClaimRedeemed(bytes32 indexed claimId, address indexed claimant);
    event ClaimRefunded(bytes32 indexed claimId, address indexed funder);
    event ProofCreated(
        uint256 indexed proofId,
        address indexed holder,
        uint64 threshold,
        uint64 expiresAt
    );
    event ProofRevealed(uint256 indexed proofId, bool outcome);

    error ZeroAddress();
    error VaultLocked(uint64 lockedUntil);
    error EmptyBatch();
    error BatchTooLarge(uint256 size);
    error LengthMismatch();
    error PayrollRunAlreadyUsed(bytes32 runId);
    error ClaimAlreadyExists(bytes32 claimId);
    error ClaimNotFound(bytes32 claimId);
    error ClaimAlreadySettled(bytes32 claimId);
    error ClaimExpired(bytes32 claimId);
    error ClaimNotExpired(bytes32 claimId);
    error ClaimBoundToOther(address boundTo);
    error BadClaimSignature();
    error NotClaimFunder();
    error ExpiryInPast();
    error ExpiryTooFar();
    error BadProofLock();
    error ProofNotFound(uint256 proofId);
    error ProofAlreadyRevealed(uint256 proofId);

    constructor(IERC7984 token_) {
        if (address(token_) == address(0)) revert ZeroAddress();
        token = token_;
    }

    // ------------------------------------------------------------------
    // Deposit / withdraw
    // ------------------------------------------------------------------

    /// @notice Move confidential USDC from the caller's wallet balance into
    ///         their encrypted vault balance.
    /// @dev Requires the caller to have set this contract as operator on the
    ///      token first (unlimited until expiry — keep the window short).
    ///      Credits only the amount that actually moved, so an underfunded
    ///      deposit credits the partial amount instead of pretending.
    /// @param encryptedAmount Amount encrypted for (this contract, caller).
    function deposit(externalEuint64 encryptedAmount, bytes calldata inputProof) external {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(token));
        euint64 moved = token.confidentialTransferFrom(msg.sender, address(this), amount);
        _creditVault(msg.sender, moved);
        emit Deposited(msg.sender);
    }

    /// @notice Move confidential USDC from the caller's vault balance back
    ///         to their wallet balance.
    /// @dev All-or-nothing: if the vault balance is below the requested
    ///      amount, exactly zero moves (no silent partial). Blocked while a
    ///      proof-of-funds lock is active. The caller should decrypt their
    ///      vault balance first so they know what to request.
    function withdraw(externalEuint64 encryptedAmount, bytes calldata inputProof) external {
        _requireUnlocked(msg.sender);
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        euint64 balance = _vaultBalance[msg.sender];
        euint64 pay = FHE.select(FHE.le(amount, balance), amount, FHE.asEuint64(0));
        _setVaultBalance(msg.sender, FHE.sub(balance, pay));
        FHE.allowTransient(pay, address(token));
        euint64 moved = token.confidentialTransfer(msg.sender, pay);
        // Self-heal bookkeeping if the token moved less than `pay` (only
        // possible if the vault's token balance fell below its liabilities,
        // which the deposit/claim flows prevent). The shortfall goes back
        // onto the caller's vault balance rather than vanishing.
        _creditVault(msg.sender, FHE.sub(pay, moved));
        emit Withdrawn(msg.sender);
    }

    /// @notice The caller's (or anyone's) encrypted vault balance handle.
    /// @dev A handle, not a number: only the account (and this contract)
    ///      can decrypt it.
    function vaultBalanceOf(address account) external view returns (euint64) {
        return _vaultBalance[account];
    }

    // ------------------------------------------------------------------
    // Payroll
    // ------------------------------------------------------------------

    /// @notice Pay a batch of recipients from the employer's vault balance.
    /// @dev Each salary is encrypted for (this contract, employer) and
    ///      stored nowhere — it is paid out in this transaction. Per line:
    ///      `pay = select(amount <= remainingBalance, amount, 0)`, so an
    ///      underfunded run pays later lines zero rather than silently
    ///      short-paying everyone; the employer decrypts their vault
    ///      balance and each employee decrypts their own wallet balance to
    ///      verify. The `pay` handle is ACL-granted to employer and
    ///      employee so both can verify that exact line. Recipient list and
    ///      timing are public; amounts are not.
    /// @param runId Single-use id (replay protection), chosen by the app.
    function runPayroll(
        bytes32 runId,
        address[] calldata recipients,
        externalEuint64[] calldata encryptedAmounts,
        bytes[] calldata inputProofs
    ) external {
        _requireUnlocked(msg.sender);
        uint256 count = recipients.length;
        if (count == 0) revert EmptyBatch();
        if (count > MAX_PAYROLL_BATCH) revert BatchTooLarge(count);
        if (encryptedAmounts.length != count || inputProofs.length != count) {
            revert LengthMismatch();
        }
        if (payrollRunUsed[msg.sender][runId]) revert PayrollRunAlreadyUsed(runId);
        payrollRunUsed[msg.sender][runId] = true;

        euint64 balance = _vaultBalance[msg.sender];
        for (uint256 i = 0; i < count; i++) {
            address recipient = recipients[i];
            if (recipient == address(0)) revert ZeroAddress();
            euint64 amount = FHE.fromExternal(encryptedAmounts[i], inputProofs[i]);
            euint64 pay = FHE.select(FHE.le(amount, balance), amount, FHE.asEuint64(0));
            balance = FHE.sub(balance, pay);
            FHE.allow(pay, msg.sender);
            FHE.allow(pay, recipient);
            FHE.allowTransient(pay, address(token));
            euint64 moved = token.confidentialTransfer(recipient, pay);
            balance = FHE.add(balance, FHE.sub(pay, moved));
        }
        _setVaultBalance(msg.sender, balance);
        emit PayrollRun(msg.sender, runId, count);
    }

    // ------------------------------------------------------------------
    // Claim links
    // ------------------------------------------------------------------

    /// @notice Escrow confidential USDC behind a secret hash until expiry.
    /// @dev Pulls from the funder's wallet balance (operator grant needed,
    ///      short window). All-or-nothing: if the funder's balance cannot
    ///      cover the full amount, the partial amount that moved is
    ///      refunded in the same transaction and the claim escrows zero —
    ///      the funder must decrypt the claim amount to confirm funding
    ///      before sending the link (the app does this).
    /// @param claimId keccak256(abi.encodePacked(secret)); secret stays in
    ///        the link fragment, generated client-side.
    /// @param boundTo If non-zero, only this address can redeem.
    /// @param ephemeral If non-zero, redemption must carry this key's
    ///        signature over the claimant (see claim()).
    function createClaim(
        bytes32 claimId,
        address boundTo,
        address ephemeral,
        uint64 expiry,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external {
        if (_claims[claimId].funder != address(0)) revert ClaimAlreadyExists(claimId);
        if (expiry <= block.timestamp) revert ExpiryInPast();
        if (expiry > block.timestamp + MAX_CLAIM_TTL) revert ExpiryTooFar();

        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(token));
        euint64 moved = token.confidentialTransferFrom(msg.sender, address(this), amount);
        euint64 escrowed = FHE.select(FHE.eq(moved, amount), moved, FHE.asEuint64(0));
        euint64 refund = FHE.sub(moved, escrowed);
        FHE.allowTransient(refund, address(token));
        token.confidentialTransfer(msg.sender, refund);

        FHE.allowThis(escrowed);
        FHE.allow(escrowed, msg.sender);
        _claims[claimId] = Claim({
            funder: msg.sender,
            boundTo: boundTo,
            ephemeral: ephemeral,
            expiry: expiry,
            amount: escrowed,
            claimed: false,
            refunded: false
        });
        emit ClaimCreated(claimId, msg.sender, boundTo, expiry);
    }

    /// @notice Redeem a claim link to the caller's wallet balance.
    /// @dev The secret is visible in calldata/mempool, so redemption is
    ///      bound: `boundTo` pins the claimant address, and/or `ephemeral`
    ///      requires a signature from the link's ephemeral key over
    ///      (claimId, claimant, chainid, this contract) — a front-runner
    ///      copying the secret cannot produce that signature for their own
    ///      address. A claim with neither is a pure bearer link; the app
    ///      always sets at least the ephemeral key.
    /// @param secret The link secret; claimId = keccak256(secret packed).
    /// @param signature Ephemeral-key signature (65 bytes), or empty when
    ///        the claim has no ephemeral key.
    function claim(bytes32 secret, bytes calldata signature) external {
        bytes32 claimId = keccak256(abi.encodePacked(secret));
        Claim storage c = _claims[claimId];
        if (c.funder == address(0)) revert ClaimNotFound(claimId);
        if (c.claimed || c.refunded) revert ClaimAlreadySettled(claimId);
        if (block.timestamp > c.expiry) revert ClaimExpired(claimId);
        if (c.boundTo != address(0) && msg.sender != c.boundTo) {
            revert ClaimBoundToOther(c.boundTo);
        }
        if (c.ephemeral != address(0)) {
            bytes32 digest = keccak256(
                abi.encodePacked(
                    "\x19Ethereum Signed Message:\n32",
                    keccak256(abi.encode(claimId, msg.sender, block.chainid, address(this)))
                )
            );
            if (_recover(digest, signature) != c.ephemeral) revert BadClaimSignature();
        }

        c.claimed = true;
        FHE.allow(c.amount, msg.sender);
        FHE.allowTransient(c.amount, address(token));
        token.confidentialTransfer(msg.sender, c.amount);
        emit ClaimRedeemed(claimId, msg.sender);
    }

    /// @notice After expiry, the funder reclaims an unredeemed claim.
    function refundClaim(bytes32 claimId) external {
        Claim storage c = _claims[claimId];
        if (c.funder == address(0)) revert ClaimNotFound(claimId);
        if (msg.sender != c.funder) revert NotClaimFunder();
        if (c.claimed || c.refunded) revert ClaimAlreadySettled(claimId);
        if (block.timestamp <= c.expiry) revert ClaimNotExpired(claimId);

        c.refunded = true;
        FHE.allowTransient(c.amount, address(token));
        token.confidentialTransfer(msg.sender, c.amount);
        emit ClaimRefunded(claimId, msg.sender);
    }

    /// @notice Public claim metadata plus the encrypted amount handle.
    /// @dev Existence, funder, binding and expiry are public by design;
    ///      the amount handle is decryptable only by funder (and claimant
    ///      after redemption).
    function getClaim(
        bytes32 claimId
    )
        external
        view
        returns (
            address funder,
            address boundTo,
            address ephemeral,
            uint64 expiry,
            euint64 amount,
            bool claimed,
            bool refunded
        )
    {
        Claim storage c = _claims[claimId];
        return (c.funder, c.boundTo, c.ephemeral, c.expiry, c.amount, c.claimed, c.refunded);
    }

    // ------------------------------------------------------------------
    // Proof-of-funds
    // ------------------------------------------------------------------

    /// @notice Prove `vaultBalance >= threshold` revealing only yes/no.
    /// @dev Computes the comparison under FHE and makes exactly that ebool
    ///      publicly decryptable — permanently, for that handle only. The
    ///      balance handle itself is never disclosed. Funds are locked
    ///      until expiry so the attestation cannot be gamed by moving
    ///      money out a block later. Threshold, holder and timing are
    ///      public; repeated proofs at different thresholds can binary-
    ///      search the balance, so verifiers should ask once (see
    ///      docs/CONFIDENTIALITY.md).
    /// @param threshold Public threshold in base units (6 decimals).
    /// @param lockSeconds How long funds stay locked / proof stays fresh.
    function createProof(uint64 threshold, uint64 lockSeconds) external returns (uint256 proofId) {
        if (lockSeconds < MIN_PROOF_LOCK || lockSeconds > MAX_PROOF_LOCK) revert BadProofLock();
        uint64 expiresAt = uint64(block.timestamp) + lockSeconds;
        if (expiresAt > lockedUntil[msg.sender]) {
            lockedUntil[msg.sender] = expiresAt;
        }

        ebool result = FHE.ge(_vaultBalance[msg.sender], FHE.asEuint64(threshold));
        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        FHE.makePubliclyDecryptable(result);

        proofId = nextProofId++;
        _proofs[proofId] = Proof({
            holder: msg.sender,
            threshold: threshold,
            createdAt: uint64(block.timestamp),
            expiresAt: expiresAt,
            result: result,
            revealed: false,
            outcome: false
        });
        emit ProofCreated(proofId, msg.sender, threshold, expiresAt);
    }

    /// @notice Record the publicly decrypted yes/no on-chain.
    /// @dev Anyone may call this with the KMS-signed decryption (fetched
    ///      off-chain via the relayer/SDK); `FHE.checkSignatures` reverts
    ///      unless the proof really attests `outcome` for this proof's
    ///      result handle. Nobody is obliged to complete the round trip —
    ///      Lattice's frontend does it immediately after createProof.
    function revealProof(uint256 proofId, bool outcome, bytes calldata decryptionProof) external {
        Proof storage p = _proofs[proofId];
        if (p.holder == address(0)) revert ProofNotFound(proofId);
        if (p.revealed) revert ProofAlreadyRevealed(proofId);

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(p.result);
        FHE.checkSignatures(handles, abi.encode(outcome), decryptionProof);

        p.revealed = true;
        p.outcome = outcome;
        emit ProofRevealed(proofId, outcome);
    }

    function getProof(
        uint256 proofId
    )
        external
        view
        returns (
            address holder,
            uint64 threshold,
            uint64 createdAt,
            uint64 expiresAt,
            ebool result,
            bool revealed,
            bool outcome
        )
    {
        Proof storage p = _proofs[proofId];
        return (p.holder, p.threshold, p.createdAt, p.expiresAt, p.result, p.revealed, p.outcome);
    }

    // ------------------------------------------------------------------
    // Internals
    // ------------------------------------------------------------------

    function _requireUnlocked(address account) internal view {
        uint64 until = lockedUntil[account];
        if (block.timestamp < until) revert VaultLocked(until);
    }

    function _setVaultBalance(address account, euint64 balance) internal {
        FHE.allowThis(balance);
        FHE.allow(balance, account);
        _vaultBalance[account] = balance;
    }

    function _creditVault(address account, euint64 amount) internal {
        _setVaultBalance(account, FHE.add(_vaultBalance[account], amount));
    }

    /// @dev ecrecover with malleability guard; returns address(0) on any
    ///      malformed signature instead of reverting with opaque data.
    function _recover(bytes32 digest, bytes calldata signature) internal pure returns (address) {
        if (signature.length != 65) return address(0);
        bytes32 r = bytes32(signature[0:32]);
        bytes32 s = bytes32(signature[32:64]);
        uint8 v = uint8(signature[64]);
        if (v != 27 && v != 28) return address(0);
        // secp256k1n / 2 — reject high-s (malleable) signatures.
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) {
            return address(0);
        }
        return ecrecover(digest, v, r, s);
    }
}
