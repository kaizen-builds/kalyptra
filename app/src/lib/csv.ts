// Payroll CSV parsing/validation. Pure and dependency-free so it can be
// unit-tested with `node --test` (app/test/csv.test.ts).
//
// Format: one recipient per line, `address,amount[,label]`. A header row
// (`address,amount`) is optional. Amounts are decimal USDC (6 decimals).
// The file is parsed in the browser only — salaries never leave the
// employer's machine in plaintext; each amount is FHE-encrypted before
// any transaction is sent.

export interface PayrollLine {
  address: string;
  /** Decimal USDC as written, e.g. "1250.50". */
  amount: string;
  label: string;
}

export interface CsvResult {
  lines: PayrollLine[];
  errors: string[];
}

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const AMOUNT_RE = /^\d+(\.\d{1,6})?$/;

export const MAX_PAYROLL_BATCH = 20;

/** Largest amount an euint64 can hold, in base units (≈ 18.4 trillion USDC). */
export const MAX_BASE_UNITS = 2n ** 64n - 1n;

export function parsePayrollCsv(text: string): CsvResult {
  const lines: PayrollLine[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  const rows = text
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r.length > 0 && !r.startsWith("#"));

  rows.forEach((row, i) => {
    const parts = row.split(",").map((p) => p.trim());
    const [address, amount, ...labelParts] = parts;
    // Optional header row.
    if (i === 0 && address.toLowerCase() === "address") return;
    const where = `line ${i + 1}`;
    if (!address || !amount) {
      errors.push(`${where}: expected "address,amount"`);
      return;
    }
    if (!ADDRESS_RE.test(address)) {
      errors.push(`${where}: "${address}" is not an EVM address`);
      return;
    }
    if (!AMOUNT_RE.test(amount) || Number(amount) <= 0) {
      errors.push(`${where}: "${amount}" is not a positive USDC amount (max 6 decimals)`);
      return;
    }
    if (toBaseUnits(amount) > MAX_BASE_UNITS) {
      errors.push(`${where}: "${amount}" is too large`);
      return;
    }
    const key = address.toLowerCase();
    if (seen.has(key)) {
      errors.push(`${where}: duplicate recipient ${address} — combine the lines first`);
      return;
    }
    seen.add(key);
    lines.push({ address, amount, label: labelParts.join(", ") });
  });

  if (lines.length > MAX_PAYROLL_BATCH) {
    errors.push(
      `${lines.length} recipients exceeds the on-chain batch cap of ${MAX_PAYROLL_BATCH} — split the run (each run needs its own id)`,
    );
  }
  if (lines.length === 0 && errors.length === 0) {
    errors.push("no payroll lines found");
  }
  return { lines, errors };
}

export type AmountCheck = { ok: true; value: bigint } | { ok: false; error: string };

/**
 * Validate a USDC amount typed by the user and convert it to base units.
 * Accepts digits with up to 6 decimals ("25", "25.5", "0.000001"); rejects
 * empty, zero, negative, commas, exponents, more than 6 decimals and
 * anything above what an euint64 can hold.
 */
export function parseUsdcAmount(input: string): AmountCheck {
  const s = input.trim();
  if (s === "") return { ok: false, error: "Enter an amount." };
  if (!AMOUNT_RE.test(s)) {
    return {
      ok: false,
      error: /^\d*\.\d{7,}$/.test(s)
        ? "USDC has 6 decimals: use at most 6 digits after the point."
        : "Enter a number like 25 or 25.50 (digits only, no commas).",
    };
  }
  const value = toBaseUnits(s);
  if (value === 0n) return { ok: false, error: "Enter an amount above 0." };
  if (value > MAX_BASE_UNITS) return { ok: false, error: "That amount is too large." };
  return { ok: true, value };
}

/** The validated value, or throws the validation message (defence in depth). */
export function requireAmount(check: AmountCheck): bigint {
  if (!check.ok) throw new Error(check.error);
  return check.value;
}

/**
 * Validate a whole number in [min, max] typed by the user (days, hours).
 */
export function parseWholeNumber(input: string, min: number, max: number, unit: string): AmountCheck {
  const s = input.trim();
  if (!/^\d+$/.test(s) || Number(s) < min || Number(s) > max) {
    return { ok: false, error: `Enter a whole number of ${unit} from ${min} to ${max}.` };
  }
  return { ok: true, value: BigInt(s) };
}

/** Decimal USDC string -> euint64 base units (6 decimals), exact. */
export function toBaseUnits(amount: string): bigint {
  // Never convert unvalidated text: "10.1234567" would otherwise silently
  // become 11.234567 USDC.
  if (!AMOUNT_RE.test(amount)) throw new Error(`"${amount}" is not a valid USDC amount (max 6 decimals)`);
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
