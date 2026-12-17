// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

/// @title IERC7984 (subset)
/// @notice The slice of the ERC-7984 confidential-token interface Kalyptra
///         depends on. Interface-only on purpose: on BSC testnet Kalyptra
///         reuses Zama's official cUSDCMock wrapper instead of deploying its
///         own token, and OpenZeppelin's confidential-contracts 0.5.3
///         predates FHEVM 0.14, so inheriting it would need a compile spike
///         first (see docs/ARCHITECTURE.md). The interface is stable either
///         way.
/// @dev Semantics that shape every caller (ERC-7984, still Draft):
///      - Transfers never revert on insufficient balance. They move
///        `min(requested, balance)` and return the amount that actually
///        moved as an encrypted handle. Tx success != full payment.
///      - There is no encrypted allowance. `setOperator` grants an operator
///        the right to move ANY amount until a timestamp.
///      - `confidentialBalanceOf` returns a handle, not a number. Only
///        accounts ACL-allowed on that exact handle can decrypt it.
interface IERC7984 {
    event ConfidentialTransfer(address indexed from, address indexed to, bytes32 indexed amount);
    event OperatorSet(address indexed holder, address indexed operator, uint48 until);

    function confidentialTotalSupply() external view returns (euint64);
    function confidentialBalanceOf(address account) external view returns (euint64);
    function isOperator(address holder, address spender) external view returns (bool);
    function setOperator(address operator, uint48 until) external;

    function confidentialTransfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 transferred);

    /// @dev Caller must be ACL-allowed on `amount` (grant the token
    ///      `FHE.allowTransient(amount, token)` first when chaining).
    function confidentialTransfer(address to, euint64 amount) external returns (euint64 transferred);

    function confidentialTransferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 transferred);

    function confidentialTransferFrom(
        address from,
        address to,
        euint64 amount
    ) external returns (euint64 transferred);
}
