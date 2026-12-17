// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "../interfaces/IERC7984.sol";

/// @title MockConfidentialToken
/// @notice TEST-ONLY ERC-7984 token with faithful transfer semantics, used
///         by the cleartext/mock FHEVM test suite in place of the official
///         cUSDCMock (which only exists on BSC testnet). Never deploy this
///         anywhere real: `mint` is permissionless and there is no
///         underlying ERC-20, wrap or unwrap.
/// @dev Faithful where it matters for Kalyptra's logic:
///      - transfers move `min(requested, balance)`, never revert on
///        insufficient balance, and return the actual `moved` handle with
///        transient ACL to the caller;
///      - operator grants are unlimited-amount until a timestamp;
///      - every new balance handle is ACL-granted to this contract and the
///        holder only;
///      - the euint64 transfer overloads require the caller to be
///        ACL-allowed on the amount handle.
contract MockConfidentialToken is ZamaBscConfig, IERC7984 {
    mapping(address account => euint64 balance) private _balances;
    mapping(address holder => mapping(address operator => uint48 until)) private _operators;
    euint64 private _totalSupply;

    error NotOperator(address holder, address spender);
    error AmountNotAllowed();

    /// @notice Test faucet: mint a cleartext amount (trivial encryption).
    function mint(address to, uint64 amount) external {
        euint64 value = FHE.asEuint64(amount);
        _totalSupply = FHE.add(_totalSupply, value);
        FHE.allowThis(_totalSupply);
        _setBalance(to, FHE.add(_balances[to], value));
    }

    function confidentialTotalSupply() external view returns (euint64) {
        return _totalSupply;
    }

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function isOperator(address holder, address spender) public view returns (bool) {
        return _operators[holder][spender] >= block.timestamp && _operators[holder][spender] != 0;
    }

    function setOperator(address operator, uint48 until) external {
        _operators[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    function confidentialTransfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 transferred) {
        return _transfer(msg.sender, to, FHE.fromExternal(encryptedAmount, inputProof));
    }

    function confidentialTransfer(address to, euint64 amount) external returns (euint64 transferred) {
        if (!FHE.isAllowed(amount, msg.sender)) revert AmountNotAllowed();
        return _transfer(msg.sender, to, amount);
    }

    function confidentialTransferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 transferred) {
        _requireOperator(from);
        return _transfer(from, to, FHE.fromExternal(encryptedAmount, inputProof));
    }

    function confidentialTransferFrom(
        address from,
        address to,
        euint64 amount
    ) external returns (euint64 transferred) {
        _requireOperator(from);
        if (!FHE.isAllowed(amount, msg.sender)) revert AmountNotAllowed();
        return _transfer(from, to, amount);
    }

    function _requireOperator(address from) internal view {
        if (from != msg.sender && !isOperator(from, msg.sender)) {
            revert NotOperator(from, msg.sender);
        }
    }

    function _transfer(address from, address to, euint64 amount) internal returns (euint64 moved) {
        euint64 fromBalance = _balances[from];
        // ERC-7984 moves min(requested, balance) — a partial amount when
        // 0 < balance < requested, not all-or-nothing.
        moved = FHE.min(amount, fromBalance);
        _setBalance(from, FHE.sub(fromBalance, moved));
        _setBalance(to, FHE.add(_balances[to], moved));
        FHE.allowThis(moved);
        FHE.allowTransient(moved, msg.sender);
        emit ConfidentialTransfer(from, to, euint64.unwrap(moved));
    }

    function _setBalance(address account, euint64 balance) internal {
        FHE.allowThis(balance);
        FHE.allow(balance, account);
        _balances[account] = balance;
    }
}
