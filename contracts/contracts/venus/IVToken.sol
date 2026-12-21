// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice The part of a Venus Core Pool vToken the batchers use.
/// @dev mint and redeem return 0 on success. Some failures return a code
///      instead of reverting, so callers must check both.
interface IVToken {
    function underlying() external view returns (address);

    function mint(uint256 mintAmount) external returns (uint256);

    function redeem(uint256 redeemTokens) external returns (uint256);
}
