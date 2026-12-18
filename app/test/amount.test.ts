import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MAX_BASE_UNITS, parsePayrollCsv, parseUsdcAmount, parseWholeNumber, requireAmount, toBaseUnits } from "../src/lib/csv.ts";

const ok = (input: string) => {
  const r = parseUsdcAmount(input);
  assert.ok(r.ok, `expected "${input}" to be valid`);
  return r.value;
};
const bad = (input: string, pattern: RegExp) => {
  const r = parseUsdcAmount(input);
  assert.ok(!r.ok, `expected "${input}" to be rejected`);
  assert.match(r.error, pattern);
};

void describe("parseUsdcAmount", () => {
  void it("converts valid amounts exactly", () => {
    assert.equal(ok("25"), 25_000_000n);
    assert.equal(ok("25.5"), 25_500_000n);
    assert.equal(ok(" 1250.50 "), 1_250_500_000n);
    assert.equal(ok("0.000001"), 1n);
    assert.equal(ok("18446744073709.551615"), MAX_BASE_UNITS);
  });

  void it("rejects more than 6 decimals instead of sending a different amount", () => {
    bad("10.1234567", /6 decimals/);
    bad("0.0000001", /6 decimals/);
  });

  void it("rejects empty, zero, negative, commas, exponents and other text", () => {
    bad("", /Enter an amount/);
    bad("0", /above 0/);
    bad("0.000000", /above 0/);
    bad("-5", /digits only/);
    bad("1,000", /digits only/);
    bad("1e3", /digits only/);
    bad("0x10", /digits only/);
    bad(".5", /digits only/);
    bad("abc", /digits only/);
  });

  void it("rejects amounts an euint64 cannot hold", () => {
    bad("18446744073709.551616", /too large/);
  });

  void it("requireAmount returns the value or throws the message", () => {
    assert.equal(requireAmount(parseUsdcAmount("2")), 2_000_000n);
    assert.throws(() => requireAmount(parseUsdcAmount("2.1234567")), /6 decimals/);
  });
});

void describe("toBaseUnits", () => {
  void it("refuses unvalidated text instead of miscounting it", () => {
    assert.throws(() => toBaseUnits("10.1234567"), /not a valid USDC amount/);
    assert.throws(() => toBaseUnits("1,000"), /not a valid USDC amount/);
  });
});

void describe("parseWholeNumber", () => {
  void it("accepts whole numbers in range and rejects the rest", () => {
    assert.deepEqual(parseWholeNumber("7", 1, 365, "days"), { ok: true, value: 7n });
    assert.equal(parseWholeNumber("0", 1, 365, "days").ok, false);
    assert.equal(parseWholeNumber("366", 1, 365, "days").ok, false);
    assert.equal(parseWholeNumber("1.5", 1, 720, "hours").ok, false);
    assert.equal(parseWholeNumber("", 1, 720, "hours").ok, false);
  });
});

void describe("payroll CSV upper bound", () => {
  void it("rejects a salary an euint64 cannot hold", () => {
    const r = parsePayrollCsv("0x1111111111111111111111111111111111111111,18446744073709.551616");
    assert.match(r.errors[0], /too large/);
  });
});
