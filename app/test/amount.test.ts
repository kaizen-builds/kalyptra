import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MAX_BASE_UNITS, parseAmount, toBaseUnits } from "../src/lib/amount.ts";

const ok = (input: string) => {
  const r = parseAmount(input);
  assert.ok(r.ok, `expected "${input}" to be valid`);
  return r.value;
};
const bad = (input: string, pattern: RegExp) => {
  const r = parseAmount(input);
  assert.ok(!r.ok, `expected "${input}" to be rejected`);
  assert.match(r.error, pattern);
};

void describe("parseAmount", () => {
  void it("converts valid amounts exactly", () => {
    assert.equal(ok("25"), 25_000_000n);
    assert.equal(ok("25.5"), 25_500_000n);
    assert.equal(ok(" 1250.50 "), 1_250_500_000n);
    assert.equal(ok("0.000001"), 1n);
    assert.equal(ok("18446744073709.551615"), MAX_BASE_UNITS);
  });

  void it("rejects more than 6 decimals instead of sending a different amount", () => {
    bad("10.1234567", /6 digits/);
    bad("0.0000001", /6 digits/);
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
});

void describe("toBaseUnits", () => {
  void it("refuses unvalidated text instead of miscounting it", () => {
    assert.throws(() => toBaseUnits("10.1234567"), /not a valid amount/);
    assert.throws(() => toBaseUnits("1,000"), /not a valid amount/);
  });
});
