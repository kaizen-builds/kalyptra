// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {BatcherConfidential} from "@openzeppelin/confidential-contracts/finance/BatcherConfidential.sol";
import {IERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/interfaces/IERC7984ERC20Wrapper.sol";
import {IVToken} from "./IVToken.sol";

/// @title VenusBatcher
/// @notice Moves many people's encrypted amounts through a public Venus market
///         as one number. Wallets join the open batch with encrypted amounts.
///         When it closes, Zama decrypts only the total. The contract takes
///         that total to Venus, and each wallet claims an encrypted share at
///         one public rate.
/// @dev Built on OpenZeppelin's BatcherConfidential, the pattern of Zama's
///      Confidential Vault. What this adds:
///      - The clock. A batch closes after `minAge`, once `minJoiners` wallets
///        are in. A batch with fewer closes only after `maxWait`, because the
///        total of a one-wallet batch IS that wallet's amount.
///        A wallet can join with 0, so this protects against quiet hours, not
///        against someone filling a batch on purpose.
///      - The Venus calls, with a retry window: if Venus refuses, the callback
///        reverts and anyone can try again. After `RETRY_WINDOW` the batch is
///        canceled and everyone can take their full amount back.
///      There is no owner, no pause and no upgrade. Every step is open to
///      anyone, so no operator can hold funds back.
abstract contract VenusBatcher is ZamaBscConfig, BatcherConfidential {
    using SafeERC20 for IERC20;

    uint256 public constant RETRY_WINDOW = 1 days;
    /// @notice Smaller totals (under 0.001 of a token) are canceled and refunded.
    ///         Venus could round them to zero shares and the batch would never settle.
    uint256 public constant MIN_TOTAL = 1_000;

    IVToken public immutable market;
    uint32 public immutable minAge;
    uint32 public immutable maxWait;
    uint32 public immutable minJoiners;

    /// @notice When the batch got its first wallet. Back to 0 if everyone leaves.
    mapping(uint256 batchId => uint64) public firstJoinAt;
    mapping(uint256 batchId => uint64) public dispatchedAt;
    /// @notice How many wallets are in the batch. Public, like the joins.
    mapping(uint256 batchId => uint32) public joiners;
    /// @notice The decrypted total a settled batch took to Venus.
    mapping(uint256 batchId => uint64) public settledTotal;
    mapping(uint256 batchId => mapping(address => bool)) public isIn;

    error BadTiming();
    error WrongMarket();
    error BatchEmpty(uint256 batchId);
    error BatchTooYoung(uint256 batchId, uint256 readyAt);
    /// @dev Venus refused. Try again, or wait until `cancelableAt`.
    error MarketRefused(uint256 batchId, uint256 cancelableAt);

    constructor(IVToken market_, uint32 minAge_, uint32 maxWait_, uint32 minJoiners_) {
        if (maxWait_ < minAge_ || maxWait_ > 7 days || minJoiners_ == 0) revert BadTiming();
        market = market_;
        minAge = minAge_;
        maxWait = maxWait_;
        minJoiners = minJoiners_;
    }

    /// @notice When the batch can close, as things stand now. 0: nobody is in.
    function readyAt(uint256 batchId) public view returns (uint256) {
        uint256 first = firstJoinAt[batchId];
        if (first == 0) return 0;
        return first + (joiners[batchId] >= minJoiners ? minAge : maxWait);
    }

    /// @notice Close the open batch and ask Zama to decrypt its total. Anyone may call.
    function dispatchBatch() public override nonReentrant {
        uint256 id = currentBatchId();
        uint256 ready = readyAt(id);
        if (ready == 0) revert BatchEmpty(id);
        if (block.timestamp < ready) revert BatchTooYoung(id, ready);
        dispatchedAt[id] = uint64(block.timestamp);
        super.dispatchBatch();
    }

    function _join(address to, euint64 amount) internal override returns (euint64) {
        uint256 id = currentBatchId();
        if (!isIn[id][to]) {
            isIn[id][to] = true;
            if (joiners[id]++ == 0) firstJoinAt[id] = uint64(block.timestamp);
        }
        return super._join(to, amount);
    }

    function _quit(uint256 batchId, address account) internal override returns (euint64) {
        if (isIn[batchId][account]) {
            isIn[batchId][account] = false;
            if (--joiners[batchId] == 0) firstJoinAt[batchId] = 0;
        }
        return super._quit(batchId, account);
    }

    /// @dev 9 decimals, as in Zama's batchers. Six would round a share by up to 1 in 1,000,000.
    function exchangeRateDecimals() public pure override returns (uint8) {
        return 9;
    }

    function _executeRoute(uint256 batchId, uint256 amount) internal override returns (ExecuteOutcome) {
        if (amount < MIN_TOTAL) return ExecuteOutcome.Cancel;
        if (_callMarket(amount * fromToken().rate())) {
            settledTotal[batchId] = uint64(amount);
            return ExecuteOutcome.Complete;
        }
        uint256 cancelableAt = dispatchedAt[batchId] + RETRY_WINDOW;
        if (block.timestamp < cancelableAt) revert MarketRefused(batchId, cancelableAt);
        return ExecuteOutcome.Cancel;
    }

    /// @return ok True only if Venus reported success.
    function _callMarket(uint256 underlyingAmount) internal virtual returns (bool ok);
}

/// @title VenusDepositBatcher
/// @notice cU in, cvU out: supplies each batch's total to Venus.
contract VenusDepositBatcher is VenusBatcher {
    using SafeERC20 for IERC20;

    constructor(
        IERC7984ERC20Wrapper cAsset,
        IERC7984ERC20Wrapper cShare,
        uint32 minAge_,
        uint32 maxWait_,
        uint32 minJoiners_
    )
        BatcherConfidential(cAsset, cShare)
        VenusBatcher(IVToken(cShare.underlying()), minAge_, maxWait_, minJoiners_)
    {
        if (market.underlying() != cAsset.underlying()) revert WrongMarket();
    }

    function routeDescription() public pure override returns (string memory) {
        return "Supply the batch total to a Venus Core Pool market";
    }

    function _callMarket(uint256 amount) internal override returns (bool ok) {
        IERC20 asset = IERC20(market.underlying());
        asset.forceApprove(address(market), amount);
        try market.mint(amount) returns (uint256 code) {
            ok = code == 0;
        } catch {}
        if (!ok) asset.forceApprove(address(market), 0);
    }
}

/// @title VenusRedeemBatcher
/// @notice cvU in, cU out: redeems each batch's total from Venus, interest included.
contract VenusRedeemBatcher is VenusBatcher {
    constructor(
        IERC7984ERC20Wrapper cShare,
        IERC7984ERC20Wrapper cAsset,
        uint32 minAge_,
        uint32 maxWait_,
        uint32 minJoiners_
    )
        BatcherConfidential(cShare, cAsset)
        VenusBatcher(IVToken(cShare.underlying()), minAge_, maxWait_, minJoiners_)
    {
        if (market.underlying() != cAsset.underlying()) revert WrongMarket();
    }

    function routeDescription() public pure override returns (string memory) {
        return "Redeem the batch total from a Venus Core Pool market";
    }

    function _callMarket(uint256 amount) internal override returns (bool ok) {
        try market.redeem(amount) returns (uint256 code) {
            ok = code == 0;
        } catch {}
    }
}
