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
  /** Smallest deposit in base units. Checked on the encrypted amount: under it, the amount comes back. */
  minTicket: bigint;
  /** What the public is told about the strategy: buckets only, no weights. */
  publicBuckets: string[];
  /** The hidden composition. In production only the curator and the auditor hold it. */
  composition: string;
  risks: string[];
  /** Reserve seeded at creation, in base units. On chain it is encrypted and only the curator reads the live value. */
  reserveSeeded: bigint;
};

const DAY = 86_400;
export const YEAR = 365 * DAY;
export const MAX_POSITION = 1_000_000n * 1_000_000n; // 1,000,000 cUSDC in base units

/**
 * The auditor named on chain for Hestia and Ploutos. A testnet demo wallet:
 * its key is held outside the repo so the auditor read can be demonstrated.
 * ACL grants are permanent, so this address is shown before anyone deposits.
 */
export const DEMO_AUDITOR = "0x9558A770BE5013A702B4086112d7Cf8776655501" as const;

export const VAULTS: VaultTerms[] = [
  {
    id: 0,
    name: "Hestia",
    tagline: "Steady treasury yield.",
    apyBps: 480,
    risk: "Low",
    lockSeconds: DAY,
    entryFeeBps: 0,
    exitFeeBps: 10,
    minTicket: 10n * 1_000_000n,
    reserveSeeded: 500n * 1_000_000n,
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
    tagline: "Private credit for approved wallets.",
    apyBps: 950,
    risk: "Medium",
    lockSeconds: 30 * DAY,
    entryFeeBps: 25,
    exitFeeBps: 50,
    minTicket: 1_000n * 1_000_000n,
    reserveSeeded: 1_000n * 1_000_000n,
    gated: true,
    auditor: { label: "Demo auditor", address: DEMO_AUDITOR },
    publicBuckets: ["Trade receivables (mock)", "Senior secured loans (mock)", "Cash buffer (mock)"],
    composition:
      "Ploutos v1 | MOCK, nothing is invested | 55% trade receivables, 35% senior secured loans, 10% cash buffer | max single obligor 8% | salt c41e02",
    risks: [
      "Mock strategy: the yield is simulated and paid from a reserve the curator funds.",
      "Approved wallets only. The curator keeps the list and can pause new deposits, not exits.",
      "30-day lock from your last deposit.",
      "The named auditor can read your position. Access is set at vault creation and cannot be taken back. You see the address before you deposit.",
    ],
  },
  {
    id: 2,
    name: "Hermes",
    tagline: "Market-neutral carry, no auditor.",
    apyBps: 1400,
    risk: "High",
    lockSeconds: 7 * DAY,
    entryFeeBps: 10,
    exitFeeBps: 30,
    minTicket: 250n * 1_000_000n,
    reserveSeeded: 1_000n * 1_000_000n,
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
  yieldEarned: bigint;
  forfeitedYield: bigint;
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
): { yieldDue: bigint; yieldEarned: bigint; forfeitedYield: bigint; exitFee: bigint; payout: bigint } {
  const elapsed = BigInt(Math.min(Math.max(0, Math.floor(heldSeconds)), YEAR));
  const ratePpm = (BigInt(v.apyBps) * 100n * elapsed) / BigInt(YEAR);
  const due = (position * ratePpm) / 1_000_000n;
  const yieldDue = reserveCovers ? due : 0n;
  const gross = position + yieldDue;
  const exitFee = (gross * BigInt(v.exitFeeBps)) / 10_000n;
  return { yieldDue, yieldEarned: due, forfeitedYield: due - yieldDue, exitFee, payout: gross - exitFee };
}

/** The user's minimum APY intent. App-level guardrail checked before signing, with a named refusal. */
export function minApyCheck(vaultApyBps: number, userMinBps: number): GateRefusal | null {
  if (!Number.isFinite(userMinBps) || userMinBps <= 0) return null;
  if (vaultApyBps < userMinBps)
    return {
      error: `BelowMinimumApy(${vaultApyBps},${userMinBps})`,
      plain: `Refused by your minimum APY rule. This vault pays a simulated ${(vaultApyBps / 100).toFixed(2)}%, below your ${(userMinBps / 100).toFixed(2)}% minimum. Nothing was deposited.`,
    };
  return null;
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
  if (now < until) return { error: `Locked(${until})`, plain: `Locked until ${new Date(until * 1000).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })}.` };
  return null;
}

export type Check = {
  name: string;
  /** "public": a revert anyone sees. "encrypted": an FHE check only you can decrypt. */
  kind: "public" | "encrypted";
  pass: boolean;
  detail: string;
};

export type DepositResult = {
  /** Set when a public check reverted the transaction. */
  reverted: GateRefusal | null;
  checks: Check[];
  /** What left your balance and stayed in the vault (after any refund). */
  kept: bigint;
  entryFee: bigint;
  /** Added to your position. */
  added: bigint;
};

/**
 * Every check deposit() runs, in the contract's order. Public checks revert;
 * encrypted ones can't without leaking the amount, so they move 0 or refund.
 * The token is OpenZeppelin ERC-7984: a transfer above the balance moves 0.
 */
export function runDeposit(
  v: VaultTerms,
  s: { paused: boolean; eligible: boolean; balance: bigint; position: bigint },
  amount: bigint,
): DepositResult {
  const checks: Check[] = [];
  const pub = (name: string, pass: boolean, detail: string) => checks.push({ name, kind: "public", pass, detail });
  const enc = (name: string, pass: boolean, detail: string) => checks.push({ name, kind: "encrypted", pass, detail });
  const none = { kept: 0n, entryFee: 0n, added: 0n };

  pub("Vault open for deposits", !s.paused, s.paused ? "Paused by the curator. Exits stay open." : "Not paused.");
  if (v.gated) {
    pub("Wallet on the approved list", s.eligible, s.eligible ? "Approved by the curator." : "Not on the list. Ask the curator for access.");
  } else pub("Wallet on the approved list", true, "Not needed: open to anyone.");
  const reverted = gateCheck(v, { exists: true, paused: s.paused, eligible: s.eligible });

  const underCap = amount <= MAX_POSITION && s.position + amount <= MAX_POSITION;
  enc("Position stays under the cap", underCap, underCap ? "Within 1,000,000 cUSDC." : "Over the cap, so 0 is requested.");
  const requested = underCap ? amount : 0n;
  const covered = requested <= s.balance;
  enc("You hold the amount", covered, covered ? "Your private balance covers it." : "Your private balance is short, so the token moves 0.");
  const moved = covered ? requested : 0n;
  // Ticket is judged on the amount asked for, so an over-balance amount does
  // not also misleadingly fail the minimum. On chain a 0 move still keeps 0.
  const ticket = amount >= v.minTicket;
  enc(
    "At least the minimum ticket",
    ticket,
    ticket ? "Meets the minimum." : "Under the minimum, so the whole amount comes straight back.",
  );
  const kept = reverted ? 0n : ticket ? moved : 0n;
  const entryFee = (kept * BigInt(v.entryFeeBps)) / 10_000n;
  return { reverted, checks, kept, entryFee, added: kept - entryFee };
}
