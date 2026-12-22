// Amounts as people type them, and as the contracts store them (6 decimals).
const AMOUNT_RE = /^\d+(\.\d{1,6})?$/;

/** Largest amount an euint64 can hold, in base units (about 18.4 trillion). */
export const MAX_BASE_UNITS = 2n ** 64n - 1n;

export type AmountCheck = { ok: true; value: bigint } | { ok: false; error: string };

/**
 * Validate an amount typed by the user and convert it to base units.
 * Accepts digits with up to 6 decimals ("25", "25.5", "0.000001"); rejects
 * empty, zero, negative, commas, exponents, more than 6 decimals and
 * anything above what an euint64 can hold.
 */
export function parseAmount(input: string): AmountCheck {
  const s = input.trim();
  if (s === "") return { ok: false, error: "Enter an amount." };
  if (!AMOUNT_RE.test(s)) {
    return {
      ok: false,
      error: /^\d*\.\d{7,}$/.test(s)
        ? "Use at most 6 digits after the point."
        : "Enter a number like 25 or 25.50 (digits only, no commas).",
    };
  }
  const value = toBaseUnits(s);
  if (value === 0n) return { ok: false, error: "Enter an amount above 0." };
  if (value > MAX_BASE_UNITS) return { ok: false, error: "That amount is too large." };
  return { ok: true, value };
}

/** Decimal string -> euint64 base units (6 decimals), exact. */
export function toBaseUnits(amount: string): bigint {
  // Never convert unvalidated text: "10.1234567" would otherwise silently
  // become 11.234567.
  if (!AMOUNT_RE.test(amount)) throw new Error(`"${amount}" is not a valid amount (max 6 decimals)`);
  const [whole, frac = ""] = amount.split(".");
  return BigInt(whole) * 1_000_000n + BigInt(frac.padEnd(6, "0"));
}

/** Base units -> display string with 2 decimals, rounded half up (display only). */
export function fromBaseUnits(value: bigint): string {
  const sign = value < 0n ? "-" : "";
  const abs = value < 0n ? -value : value;
  const centsTotal = (abs + 5_000n) / 10_000n;
  const whole = centsTotal / 100n;
  const cents = centsTotal % 100n;
  return `${sign}${whole.toLocaleString("en-US")}.${cents.toString().padStart(2, "0")}`;
}
