// The yield-gate catalogue and its maths. Every strategy here is a MOCK:
// nothing is invested, and the APY is a simulation paid from a reserve the
// curator funds. The maths mirrors contracts/contracts/KalyptraYieldGate.sol
// exactly, so the app can show a quote that matches what the vault pays.
import { keccak256, stringToHex, type Hex } from "viem";

import { unlockLabel } from "./time.ts";

export type Risk = "Low" | "Medium" | "High";

export type VaultTerms = {
  id: number;
  name: string; // Greek, like the rest of Lattice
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
  /**
   * PLANNED: where each bucket would go on BNB Chain mainnet. Not live, not on
   * testnet, and not part of the on-chain strategy commitment.
   */
  mainnetRoute: { bucket: string; route: string }[];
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
    gated: false,
    auditor: { label: "Demo auditor", address: DEMO_AUDITOR },
    publicBuckets: ["Short-dated government bills (mock)", "Cash buffer (mock)"],
    composition:
      "Hestia v1 | MOCK, nothing is invested | 72% short-dated government bills, 28% cash buffer | rebalance weekly | salt 7f3a91",
    mainnetRoute: [
      { bucket: "Cash buffer", route: "Venus Core Pool, USDT or USDC supply market (vTokens)" },
      { bucket: "Short-dated government bills", route: "A tokenized treasury fund issued on BNB Chain, held by the vault" },
    ],
    risks: [
      "Mock strategy: the yield is simulated and paid from a reserve the curator funds.",
      "If the reserve runs short, you get your money back with 0 yield, never part.",
      "Testnet only, unaudited.",
    ],
  },
  {
    id: 1,
    name: "Ploutos",
    tagline: "For approved wallets, with a 30-day lock.",
    apyBps: 950,
    risk: "Medium",
    lockSeconds: 30 * DAY,
    entryFeeBps: 25,
    exitFeeBps: 50,
    minTicket: 1_000n * 1_000_000n,
    gated: true,
    auditor: { label: "Demo auditor", address: DEMO_AUDITOR },
    publicBuckets: ["Trade receivables (mock)", "Senior secured loans (mock)", "Cash buffer (mock)"],
    composition:
      "Ploutos v1 | MOCK, nothing is invested | 55% trade receivables, 35% senior secured loans, 10% cash buffer | max single obligor 8% | salt c41e02",
    mainnetRoute: [
      { bucket: "Trade receivables, senior secured loans", route: "Off-chain credit through a regulated originator. Not a BSC DeFi protocol" },
      { bucket: "Cash buffer", route: "Venus Core Pool, stablecoin supply market" },
    ],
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
    tagline: "Market-neutral carry, no vault auditor.",
    apyBps: 1400,
    risk: "High",
    lockSeconds: 7 * DAY,
    entryFeeBps: 10,
    exitFeeBps: 30,
    minTicket: 250n * 1_000_000n,
    gated: true,
    auditor: null,
    publicBuckets: ["Funding-rate carry (mock)", "Hedged spot (mock)"],
    composition:
      "Hermes v1 | MOCK, nothing is invested | 60% funding-rate carry, 40% hedged spot | max leverage 2x | salt 9be7d5",
    mainnetRoute: [
      { bucket: "Hedged spot", route: "slisBNB from Lista DAO liquid staking, with the BNB price exposure hedged" },
      { bucket: "Funding-rate carry", route: "Short perpetuals against the spot leg. Rebalancing swaps on PancakeSwap" },
    ],
    risks: [
      "Mock strategy: the yield is simulated and paid from a reserve the curator funds.",
      "High risk label: a real carry strategy can lose money. This mock cannot, and says so.",
      "No vault auditor: only you, and anyone you share access with, can read your position.",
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

export type ExitBreakdown = {
  principal: bigint;
  yieldDue: bigint;
  yieldPaid: bigint;
  yieldForfeited: bigint;
  exitFee: bigint;
  payout: bigint;
  reserveCovers: boolean;
};

/** Full exit evidence: what was due, what the reserve paid, fee and payout. */
export function exitBreakdown(
  v: Pick<VaultTerms, "apyBps" | "exitFeeBps">,
  position: bigint,
  heldSeconds: number,
  reserveCovers: boolean,
): ExitBreakdown {
  const covered = exitQuote(v, position, heldSeconds, true);
  const actual = exitQuote(v, position, heldSeconds, reserveCovers);
  return {
    principal: position,
    yieldDue: covered.yieldDue,
    yieldPaid: actual.yieldDue,
    yieldForfeited: covered.yieldDue - actual.yieldDue,
    exitFee: actual.exitFee,
    payout: actual.payout,
    reserveCovers,
  };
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
  if (now < until) return { error: `Locked(${until})`, plain: `Locked until ${unlockLabel(until, now)}.` };
  return null;
}

export type Check = {
  name: string;
  /** public: a revert anyone sees. encrypted: an FHE check only you can decrypt.
   *  browser: your own rule, checked before anything is sent. */
  kind: "public" | "encrypted" | "browser";
  pass: boolean;
  /** False when an earlier public check refused before this check ran. */
  reached?: boolean;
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

  const notReached = (name: string, kind: Check["kind"]) =>
    checks.push({ name, kind, pass: false, reached: false, detail: "Not reached: an earlier public check refused first." });
  const encryptedNames = ["Position stays under the cap", "You hold the amount", "At least the minimum ticket"];
  pub("Vault open for deposits", !s.paused, s.paused ? "Paused by the curator. Exits stay open." : "Not paused.");
  if (s.paused) {
    notReached("Wallet on the approved list", "public");
    encryptedNames.forEach((n) => notReached(n, "encrypted"));
    return { reverted: gateCheck(v, { exists: true, paused: true, eligible: s.eligible }), checks, ...none };
  }
  if (v.gated) {
    pub("Wallet on the approved list", s.eligible, s.eligible ? "Approved by the curator." : "Not on the list. Ask the curator for access.");
    if (!s.eligible) {
      encryptedNames.forEach((n) => notReached(n, "encrypted"));
      return { reverted: gateCheck(v, { exists: true, paused: false, eligible: false }), checks, ...none };
    }
  } else pub("Open to all wallets", true, "This vault keeps no approved list.");

  // Each check grades the amount typed, not the amount an earlier failed
  // check would move. Otherwise 999,999 reads as under a 10 minimum, and a
  // top-up over balance reads as covered because 0 would move. The kept
  // amount below still mirrors the contract: any failed encrypted check
  // keeps 0.
  const underCap = amount <= MAX_POSITION && s.position + amount <= MAX_POSITION;
  enc("Position stays under the cap", underCap, underCap ? "Within 1,000,000 cUSDC." : "Over the cap, so 0 is requested.");
  const covered = amount <= s.balance;
  enc("You hold the amount", covered, covered ? "Your private balance covers it." : "Your private balance is short, so the token moves 0.");
  const ticket = amount >= v.minTicket;
  enc(
    "At least the minimum ticket",
    ticket,
    ticket ? `Meets the ${fmt(v.minTicket)} cUSDC minimum.` : `Under the ${fmt(v.minTicket)} cUSDC minimum, so the whole amount comes straight back.`,
  );
  const kept = underCap && covered && ticket ? amount : 0n;
  const entryFee = (kept * BigInt(v.entryFeeBps)) / 10_000n;
  return { reverted: null, checks, kept, entryFee, added: kept - entryFee };
}

/**
 * Depositor guardrail: the lowest APY this depositor accepts, in basis points
 * (0 = no minimum). Checked in the browser against the vault's public on-chain
 * APY before anything is sent. It is not a contract check.
 */
export const MIN_APY_CHOICES = [0, 500, 800, 1000] as const;
export function belowMinApy(v: { apyBps: number }, minApyBps: number): boolean {
  return minApyBps > 0 && v.apyBps < minApyBps;
}
/** The minimum-APY rule as a check row, so the table shows the preblock too. */
export function minApyCheck(v: { apyBps: number }, minApyBps: number): Check {
  const pass = !belowMinApy(v, minApyBps);
  return {
    name: minApyBps > 0 ? `Your minimum APY (${pct(minApyBps)})` : "Your minimum APY (none set)",
    kind: "browser",
    pass,
    detail:
      minApyBps === 0
        ? "No minimum set, so this rule refuses nothing."
        : pass
          ? `Simulated APY ${pct(v.apyBps)} meets your minimum.`
          : `Simulated APY ${pct(v.apyBps)} is below your minimum, so the deposit is refused in your browser before anything is sent.`,
  };
}
export function readMinApy(store: Pick<Storage, "getItem"> | undefined): number {
  const n = Number(store?.getItem("kal.minApy") ?? 0);
  return (MIN_APY_CHOICES as readonly number[]).includes(n) ? n : 0;
}

/** A cUSDC amount for terms and warnings: "10", "1,000", "997.5". */
export const fmt = (v: bigint) => (Number(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * What the app says before a deposit is sent. `block` stops the deposit: the
 * contract would take it, keep 0, and still restart your lock and cost gas.
 * `balance` is null when the
 * private balance has not been decrypted yet, so it can't be checked.
 */
export function depositGuard(
  v: Pick<VaultTerms, "minTicket">,
  amount: bigint,
  s: { balance: bigint | null; position: bigint },
): { block: string | null; warn: string | null } {
  if (amount > MAX_POSITION || s.position + amount > MAX_POSITION)
    return {
      block: `Over the ${fmt(MAX_POSITION)} cUSDC position cap. The vault would move 0. Enter less.`,
      warn: null,
    };
  if (s.balance !== null && amount > s.balance)
    return {
      // Never name the balance here: this error can show while it is sealed.
      block: "More than your private balance. The token would move 0. Shield more first, or enter less.",
      warn: null,
    };
  if (amount < v.minTicket)
    return {
      block: `Under the ${fmt(v.minTicket)} cUSDC minimum. Nothing is added, the whole amount would come straight back, and your lock would still restart. Enter at least the minimum.`,
      warn: null,
    };
  return { block: null, warn: null };
}

/**
 * The reserve is encrypted, so the app can't read it. It can compare the
 * yield this deposit would earn in a year with what the curator funded.
 */
export function reserveWarning(
  v: Pick<VaultTerms, "apyBps" | "entryFeeBps" | "exitFeeBps" | "lockSeconds">,
  amount: bigint,
  reserveFunded: bigint,
): string | null {
  const position = amount - (amount * BigInt(v.entryFeeBps)) / 10_000n;
  const yearYield = exitQuote(v, position, YEAR, true).yieldDue;
  if (yearYield <= reserveFunded) return null;
  return `A year of simulated yield on this amount is ${fmt(yearYield)} cUSDC. The curator initially funded ${fmt(reserveFunded)} cUSDC of reserve, shared by every depositor. That is the amount funded, not a live balance. Exits paid since reduce it. If the reserve can't cover your yield when you exit, you get your position back with 0 yield, minus the exit fee.`;
}
