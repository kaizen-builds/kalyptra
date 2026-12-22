// The sample account: what it starts with, and how its deposits move.
// Nothing here touches the chain. The starting amounts are quoted in the app,
// on the judge page and in the README; app/test/sample.test.ts keeps them equal.
import { countdown } from "./venus.ts";

export const SAMPLE_U = 1_000_000_000n;
/** One line, used wherever the sample is introduced. */
export const SAMPLE_START = "1,000 private U and nothing in the vault";

/** The other wallet in every sample batch, so the public total is not yours alone. */
export const SAMPLE_OTHER = 150_000_000n;
/** Used only when Venus could not be read. Otherwise the sample earns what Venus pays now. */
export const SAMPLE_APY_BPS = 250;
export const BATCH_WAIT = 120;
const YEAR = 365n * 86_400n;

export type SampleSide = "deposit" | "redeem";
export type SampleBatch = { side: SampleSide; amount: bigint; readyAt: number; stage: "open" | "closed" | "claim" };
export type SampleVenus = {
  /** Private U in the wallet. */
  u: bigint;
  /** In Venus: value when last touched, and when that was. */
  held: bigint;
  since: number;
  /** Yearly rate in basis points, read from Venus. Null until it answers. */
  bps: number | null;
  batch: SampleBatch | null;
};
export const newSampleVenus = (bps: number | null = null): SampleVenus => ({ u: SAMPLE_U, held: 0n, since: 0, bps, batch: null });
export const rateBps = (s: SampleVenus) => s.bps ?? SAMPLE_APY_BPS;

/** Follow Venus's rate while nothing is in, then hold it, so a balance on screen never jumps. */
export const withRate = (s: SampleVenus, bps: number | null): SampleVenus =>
  bps === null || bps === s.bps || s.held > 0n || s.batch ? s : { ...s, bps };

/** Value in Venus now, with interest at the sample's rate. */
export function worth(s: SampleVenus, now: number): bigint {
  const t = BigInt(Math.max(0, now - s.since));
  return s.held + (s.held * BigInt(rateBps(s)) * t) / (10_000n * YEAR);
}

/** Join a batch. Null when it can't be done: one batch at a time, never over the balance. */
export function join(s: SampleVenus, side: SampleSide, amount: bigint, now: number): SampleVenus | null {
  if (s.batch || amount <= 0n) return null;
  const batch: SampleBatch = { side, amount, readyAt: now + BATCH_WAIT, stage: "open" };
  if (side === "deposit") return amount > s.u ? null : { ...s, u: s.u - amount, batch };
  const w = worth(s, now);
  return amount > w ? null : { ...s, held: w - amount, since: now, batch };
}

/** Leave while the batch is open: the whole amount comes back. */
export function leave(s: SampleVenus, now: number): SampleVenus {
  if (s.batch?.stage !== "open") return s;
  const b = s.batch;
  return b.side === "deposit" ? { ...s, u: s.u + b.amount, batch: null } : { ...s, held: worth(s, now) + b.amount, since: now, batch: null };
}

/** The next step for the batch: close, settle, then claim. */
export function advance(s: SampleVenus, now: number): SampleVenus {
  const b = s.batch;
  if (!b) return s;
  if (b.stage === "open") return now < b.readyAt ? s : { ...s, batch: { ...b, stage: "closed" } };
  if (b.stage === "closed") return { ...s, batch: { ...b, stage: "claim" } };
  return b.side === "deposit" ? { ...s, held: worth(s, now) + b.amount, since: now, batch: null } : { ...s, u: s.u + b.amount, batch: null };
}

export const batchTotal = (b: SampleBatch) => b.amount + SAMPLE_OTHER;
export const batchWait = (b: SampleBatch, now: number) => (now >= b.readyAt ? null : countdown(b.readyAt - now));

/** JSON has no bigint, so amounts are saved as text. */
export const packVenus = (s: SampleVenus) => JSON.stringify(s, (_, v) => (typeof v === "bigint" ? `${v}n` : v));
export function unpackVenus(text: string | undefined): SampleVenus {
  try {
    const s = JSON.parse(text ?? "", (_, v) => (typeof v === "string" && /^\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v));
    return typeof s?.u === "bigint" && typeof s.held === "bigint" && (s.bps === null || Number.isInteger(s.bps)) ? s : newSampleVenus();
  } catch {
    return newSampleVenus();
  }
}
