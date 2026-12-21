// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";

/// @title LatticeWrapper
/// @notice An ERC-20 token in encrypted form (ERC-7984). Used twice: for the
///         market's asset (U becomes cU) and for Venus's own share token (vU
///         becomes cvU). Wrapping is public, balances and transfers are not.
/// @dev OpenZeppelin's wrapper, unchanged. No owner, no pause, no upgrade.
contract LatticeWrapper is ZamaBscConfig, ERC7984ERC20Wrapper {
    constructor(
        IERC20 underlying_,
        string memory name_,
        string memory symbol_
    ) ERC7984(name_, symbol_, "") ERC7984ERC20Wrapper(underlying_) {}
}
