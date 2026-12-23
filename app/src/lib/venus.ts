// The vault's contracts and maths. Interest comes from Venus's own Core Pool
// market for U on BNB Chain testnet. Wallets join a batch with encrypted
// amounts, and only the batch total goes to Venus.
// Addresses are checked against contracts/deployments/venus-vault.json by
// app/test/venus.test.ts.
import { parseAbi, type Address } from "viem";

export const VENUS = {
  asset: "0x180Bc1a9843A65D4116e44886FD3558515a56A49" as Address, // U, 18 decimals
  vToken: "0x93969F17d4c1C7B22000eA26D5C2766E0f616D90" as Address, // vU, 8 decimals
  cU: "0x898da3ff667e6916ef181e5e670b47965ad01044" as Address, // 6 decimals
  cvU: "0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93" as Address, // 6 decimals
  deposit: "0x3894136fe93c2a236a49efce66889c143b70b30c" as Address,
  redeem: "0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec" as Address,
} as const;

const C_UNIT = 10n ** 12n; // one cU base unit (6 decimals) in U base units (18)
const V_UNIT = 100n; // one cvU base unit (6 decimals) in vU base units (8)
const WAD = 10n ** 18n;

/** The one token in the vault. Symbol and name as they read on chain. */
export const TOKEN = { symbol: "U", name: "United Stables", market: "vU" } as const;
export const TOKEN_LINE = "U is United Stables, a dollar stablecoin with its own market on Venus. Here it is free test money.";

/** Said before you deposit, not after. */
export const WAIT_LINE = "It then waits 2 to 10 minutes for other deposits, so the amounts mix. You can leave until it is sent.";

/** Turning private U back into plain U is public, so say so first. */
export const PLAIN_LINE = "This step is public: anyone can see how much you turn back. Your wallet asks twice.";
export const PLAIN_LINK_LINE = "Turning back all of it right after a withdrawal shows what you held. Turn back only what you need.";

/** What a withdrawal gives you, said before you ask for it. */
export const WITHDRAW_LINE = "No lock, but it waits 2 to 10 minutes for other withdrawals, so the amounts mix. You get private U (cU) back, with interest.";

export const U_ABI = parseAbi([
  "function faucet(uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
]);
export const VTOKEN_ABI = parseAbi([
  "function exchangeRateStored() view returns (uint256)",
  "function supplyRatePerBlock() view returns (uint256)",
]);
export const WRAPPER_ABI = parseAbi([
  "function wrap(address to, uint256 amount) returns (bytes32)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
  "function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes inputProof, bytes data) returns (bytes32)",
  "function unwrapAmount(bytes32 unwrapRequestId) view returns (bytes32)",
  "function unwrap(address from, address to, bytes32 encryptedAmount, bytes inputProof) returns (bytes32)",
  "function finalizeUnwrap(bytes32 unwrapRequestId, uint64 unwrapAmountCleartext, bytes decryptionProof)",
  "function unwrapRequester(bytes32 unwrapRequestId) view returns (address)",
  "event UnwrapRequested(address indexed receiver, bytes32 indexed unwrapRequestId, bytes32 amount)",
]);
export const BATCHER_ABI = parseAbi([
  "function currentBatchId() view returns (uint256)",
  "function batchState(uint256 batchId) view returns (uint8)",
  "function readyAt(uint256 batchId) view returns (uint256)",
  "function joiners(uint256 batchId) view returns (uint32)",
  "function isIn(uint256 batchId, address account) view returns (bool)",
  "function deposits(uint256 batchId, address account) view returns (bytes32)",
  "function settledTotal(uint256 batchId) view returns (uint64)",
  "function unwrapRequestId(uint256 batchId) view returns (bytes32)",
  "function dispatchBatch()",
  "function dispatchBatchCallback(uint256 batchId, uint64 unwrapAmountCleartext, bytes decryptionProof)",
  "function claim(uint256 batchId, address account) returns (bytes32)",
  "function quit(uint256 batchId) returns (bytes32)",
  "error BatchEmpty(uint256 batchId)",
  "error BatchTooYoung(uint256 batchId, uint256 readyAt)",
  "error BatchUnexpectedState(uint256 batchId, uint8 current, bytes32 expectedStates)",
  "error MarketRefused(uint256 batchId, uint256 cancelableAt)",
  "error ZeroDeposits(uint256 batchId, address account)",
]);

/** BatchState in OpenZeppelin's BatcherConfidential. */
export const PENDING = 0, DISPATCHED = 1, FINALIZED = 2, CANCELED = 3;

export type Side = "deposit" | "redeem";
export type Stage = "open" | "ready" | "closed" | "claim" | "canceled" | "done";

/** Where a batch is, and so what the next button does. */
export function stage(state: number, readyAt: number, now: number, claimed = false): Stage {
  if (claimed && (state === FINALIZED || state === CANCELED)) return "done";
  if (state === FINALIZED) return "claim";
  if (state === CANCELED) return "canceled";
  if (state === DISPATCHED) return "closed";
  return readyAt > 0 && now >= readyAt ? "ready" : "open";
}

/** Public U needed to back an amount of cU. */
export const toAsset = (cu: bigint) => cu * C_UNIT;

/** What cvU is worth in cU at Venus's exchange rate. Rounds down, as Venus does. */
export const sharesToU = (cvu: bigint, exchangeRate: bigint) => (cvu * V_UNIT * exchangeRate) / WAD / C_UNIT;

/** cvU to redeem for at least `cu`. Rounds up, and never past what is held. */
export function uToShares(cu: bigint, exchangeRate: bigint, held: bigint): bigint {
  if (exchangeRate === 0n) return 0n;
  const per = V_UNIT * exchangeRate;
  const want = (cu * C_UNIT * WAD + per - 1n) / per;
  return want > held ? held : want;
}

/** BNB testnet makes a block about every 0.45 s (measured 21 Dec 2026). */
export const BLOCK_SECONDS = 0.45;
export const supplyApy = (ratePerBlock: bigint) => (Number(ratePerBlock) / 1e18) * ((365 * 86_400) / BLOCK_SECONDS) * 100;

/** "1:05" for the countdown on an open batch. */
export function countdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
