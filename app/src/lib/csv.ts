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

/** Decimal USDC string -> euint64 base units (6 decimals), exact. */
export function toBaseUnits(amount: string): bigint {
  const [whole, frac = ""] = amount.split(".");
  return BigInt(whole) * 1_000_000n + BigInt(frac.padEnd(6, "0"));
}

/** Base units -> display string with 2 decimals (display only). */
export function fromBaseUnits(value: bigint): string {
  const whole = value / 1_000_000n;
  const cents = (value % 1_000_000n) / 10_000n;
  return `${whole.toLocaleString("en-US")}.${cents.toString().padStart(2, "0")}`;
}
