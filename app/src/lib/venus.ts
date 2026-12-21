// Venus BSC testnet Core Pool markets, read only.
// Addresses from Venus official docs (docs-v4.venus.io/deployed-contracts/markets),
// verified live on chain 97 on 21 Dec 2026: code exists, underlying matches,
// markets are listed and mint is not paused (comptroller actionPaused mint = false).
// Kalyptra does not supply to these markets yet. Strategies stay mock and the
// APY stays simulated until a curator supply and redeem are proved on chain.
// Lista Earn has zero vaults on BSC testnet, so Lista exposure on testnet is
// only through Venus markets such as vslisBNB and vlisUSD. No Lista Earn claim.
export const VENUS_COMPTROLLER = "0x94d1820b2D1c7c7452A163983Dc888CEC546b77D" as const;
export const VENUS_MARKETS = [
  { symbol: "vUSDC", address: "0xD5C4C2e2facBEB59D0216D0595d63FcDc6F9A1a7", underlying: "USDC", underlyingAddress: "0x16227D60f7a0e586C66B005219dfc887D13C9531" },
  { symbol: "vslisBNB", address: "0xaB5504A3cde0d8253E8F981D663c7Ff7128B3e56", underlying: "slisBNB (Lista)", underlyingAddress: "0xd2aF6A916Bc77764dc63742BC30f71AF4cF423F4" },
  { symbol: "vlisUSD", address: "0x9447b1D4Bd192f25416B6aCc3B7f06be2f7D6309", underlying: "lisUSD (Lista)", underlyingAddress: "0xe73774DfCD551BF75650772dC2cC56a2B6323453" },
] as const;

/** Base supply APY from supplyRatePerBlock. BSC blocks are about 3 seconds. No Prime or boosted rate. */
export function venusSupplyApyPct(supplyRatePerBlock: bigint): number {
  const blocksPerYear = (365 * 24 * 3600) / 3;
  return (Number(supplyRatePerBlock) / 1e18) * blocksPerYear * 100;
}
