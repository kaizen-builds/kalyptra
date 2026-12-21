// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Local tests only. An 18-decimal token with an open faucet, like Venus's test U.
contract MockAsset is ERC20("Mock U", "U") {
    function faucet(uint256 amount) external {
        _mint(msg.sender, amount);
    }
}

/// @dev Local tests only. A vToken: 8 decimals, a settable exchange rate, and
///      the two ways Venus can fail (an error code, or a revert).
contract MockVToken is ERC20("Mock vU", "vU") {
    enum Mode {
        Ok,
        Code,
        Revert
    }
    address public immutable underlying;
    uint256 public exchangeRateStored = 1e28;
    Mode public mode;

    constructor(address underlying_) {
        underlying = underlying_;
    }

    function decimals() public pure override returns (uint8) {
        return 8;
    }

    function setExchangeRate(uint256 r) external {
        exchangeRateStored = r;
    }

    function setMode(Mode m) external {
        mode = m;
    }

    function mint(uint256 amount) external returns (uint256) {
        if (mode == Mode.Code) return 1;
        require(mode != Mode.Revert, "paused");
        ERC20(underlying).transferFrom(msg.sender, address(this), amount);
        _mint(msg.sender, (amount * 1e18) / exchangeRateStored);
        return 0;
    }

    function redeem(uint256 shares) external returns (uint256) {
        if (mode == Mode.Code) return 1;
        require(mode != Mode.Revert, "paused");
        _burn(msg.sender, shares);
        ERC20(underlying).transfer(msg.sender, (shares * exchangeRateStored) / 1e18);
        return 0;
    }
}
