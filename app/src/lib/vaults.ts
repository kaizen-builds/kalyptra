// The yield-gate catalogue and its maths. Every strategy here is a MOCK:
// nothing is invested, and the APY is a simulation paid from a reserve the
// curator funds. The maths mirrors contracts/contracts/KalyptraYieldGate.sol
// exactly, so the app can show a quote that matches what the vault pays.
import { keccak256, stringToHex, type Hex } from "viem";

export type Risk = "Low" | "Medium" | "High";

export type VaultTerms = {
  id: number;
  name: string; // Greek, like the rest of Kalyptra
  tagline: string;
  apyBps: number; // simulated
  risk: Risk;
  lockSeconds: number;
  entryFeeBps: number;
  exitFeeBps: number;
  gated: boolean; // allowlist only
  auditor: { label: string; address: `0x${string}` } | null;
  /** What the public is told about the strategy: buckets only, no weights. */
  publicBuckets: string[];
  /** The hidden composition. In production only the curator and the auditor hold it. */
  composition: string;
  risks: string[];
};

const DAY = 86_400;
export const YEAR = 365 * DAY;
export const MAX_POSITION = 1_000_000n * 1_000_000n; // 1,000,000 cUSDC in base units

/** A clearly fake auditor address for the demo catalogue. */
export const DEMO_AUDITOR = "0xA0D17000000000000000000000000000000A0D17" as const;

export const VAULTS: VaultTerms[] = [
  {
    id: 0,
    name: "Hestia",
    tagline: "Steady treasury yield. Mock strategy.",
    apyBps: 480,
    risk: "Low",
    lockSeconds: DAY,
    entryFeeBps: 0,
    exitFeeBps: 10,
    gated: false,
    auditor: { label: "Demo auditor", address: DEMO_AUDITOR },
    publicBuckets: ["Short-dated government bills (mock)", "Cash buffer (mock)"],
    composition:
      "Hestia v1 | MOCK, nothing is invested | 72% short-dated government bills, 28% cash buffer | rebalance weekly | salt 7f3a91",
    risks: [
      "Mock strategy: the yield is simulated and paid from a reserve the curator funds.",
      "If the reserve runs short, you get your money back with 0 yield, never part.",
      "Testnet only, unaudited.",
    ],
  },
  {
    id: 1,
    name: "Ploutos",
    tagline: "Private credit for approved wallets. Mock strategy.",
    apyBps: 950,
    risk: "Medium",
    lockSeconds: 30 * DAY,
    entryFeeBps: 25,
    exitFeeBps: 50,
    gated: true,
    auditor: { label: "Demo auditor", address: DEMO_AUDITOR },
    publicBuckets: ["Trade receivables (mock)", "Senior secured loans (mock)", "Cash buffer (mock)"],
    composition:
      "Ploutos v1 | MOCK, nothing is invested | 55% trade receivables, 35% senior secured loans, 10% cash buffer | max single obligor 8% | salt c41e02",
    risks: [
      "Mock strategy: the yield is simulated and paid from a reserve the curator funds.",
      "Approved wallets only. The curator keeps the list and can pause new deposits, not exits.",
      "30-day lock from your last deposit.",
      "The named auditor can read your position. You see this before you deposit.",
    ],
  },
  {
    id: 2,
    name: "Hermes",
    tagline: "Market-neutral carry, no auditor. Mock strategy.",
    apyBps: 1400,
    risk: "High",
    lockSeconds: 7 * DAY,
    entryFeeBps: 10,
    exitFeeBps: 30,
    gated: true,
    auditor: null,
    publicBuckets: ["Funding-rate carry (mock)", "Hedged spot (mock)"],
    composition:
      "Hermes v1 | MOCK, nothing is invested | 60% funding-rate carry, 40% hedged spot | max leverage 2x | salt 9be7d5",
    risks: [
      "Mock strategy: the yield is simulated and paid from a reserve the curator funds.",
      "High risk label: a real carry strategy can lose money. This mock cannot, and says so.",
      "No auditor: only you can read your position.",
    ],
  },
];

/** The value the vault stores on chain: keccak256 of the composition text. */
export function strategyCommitment(composition: string): Hex {
  return keccak256(stringToHex(composition));
}

export const pct = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 2)}%`;

export function lockLabel(seconds: number): string {
  if (seconds === 0) return "None";
  const d = seconds / DAY;
  return d === 1 ? "1 day" : `${d} days`;
}

export type Quote = {
  entryFee: bigint;
  position: bigint;
  yieldDue: bigint;
  exitFee: bigint;
  payout: bigint;
};

/**
 * What the vault would pay for `amount` held `heldSeconds`, if the reserve
 * covers the yield. Same integer maths and rounding as the contract.
 */
export function quote(v: Pick<VaultTerms, "apyBps" | "entryFeeBps" | "exitFeeBps">, amount: bigint, heldSeconds: number): Quote {
  const entryFee = (amount * BigInt(v.entryFeeBps)) / 10_000n;
  const position = amount - entryFee;
  return { entryFee, position, ...exitQuote(v, position, heldSeconds, true) };
}

export function exitQuote(
  v: Pick<VaultTerms, "apyBps" | "exitFeeBps">,
  position: bigint,
  heldSeconds: number,
  reserveCovers: boolean,
): { yieldDue: bigint; exitFee: bigint; payout: bigint } {
  const elapsed = BigInt(Math.min(Math.max(0, Math.floor(heldSeconds)), YEAR));
  const ratePpm = (BigInt(v.apyBps) * 100n * elapsed) / BigInt(YEAR);
  const due = (position * ratePpm) / 1_000_000n;
  const yieldDue = reserveCovers ? due : 0n;
  const gross = position + yieldDue;
  const exitFee = (gross * BigInt(v.exitFeeBps)) / 10_000n;
  return { yieldDue, exitFee, payout: gross - exitFee };
}

export type GateRefusal = { error: string; plain: string };

/** The public checks deposit() runs, in the same order. Null means it passes. */
export function gateCheck(
  v: Pick<VaultTerms, "id" | "gated">,
  s: { exists: boolean; paused: boolean; eligible: boolean },
): GateRefusal | null {
  if (!s.exists) return { error: `UnknownVault(${v.id})`, plain: "There is no vault with this number." };
  if (s.paused) return { error: `VaultPaused(${v.id})`, plain: "The curator has paused new deposits. Exits stay open." };
  if (v.gated && !s.eligible)
    return { error: `NotEligible(${v.id}, you)`, plain: "This vault is for approved wallets only, and yours is not on the list." };
  return null;
}

/** Exit is refused until the lock from the last deposit has passed. */
export function exitCheck(lastDepositAt: number, lockSeconds: number, now: number): GateRefusal | null {
  const until = lastDepositAt + lockSeconds;
  if (now < until) return { error: `Locked(${until})`, plain: `Locked until ${new Date(until * 1000).toLocaleString()}.` };
  return null;
}
