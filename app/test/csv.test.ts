import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fromBaseUnits, parsePayrollCsv, toBaseUnits } from "../src/lib/csv.ts";

const A = "0x1111111111111111111111111111111111111111";
const B = "0x2222222222222222222222222222222222222222";

void describe("parsePayrollCsv", () => {
  void it("parses lines with an optional header and labels", () => {
    const { lines, errors } = parsePayrollCsv(
      `address,amount,label\n${A},1250.50,Ada\n${B},900\n`,
    );
    assert.deepEqual(errors, []);
    assert.equal(lines.length, 2);
    assert.equal(lines[0].label, "Ada");
    assert.equal(lines[1].amount, "900");
  });

  void it("rejects bad addresses, bad amounts, duplicates and empty files", () => {
    assert.match(parsePayrollCsv("not-an-address,10").errors[0], /not an EVM address/);
    assert.match(parsePayrollCsv(`${A},-5`).errors[0], /not a positive/);
    assert.match(parsePayrollCsv(`${A},1.1234567`).errors[0], /not a positive/);
    assert.match(parsePayrollCsv(`${A},0`).errors[0], /not a positive/);
    assert.match(parsePayrollCsv(`${A},1\n${A},2`).errors[0], /duplicate/);
    assert.match(parsePayrollCsv("").errors[0], /no payroll lines/);
  });

  void it("flags batches above the on-chain cap", () => {
    const rows = Array.from(
      { length: 21 },
      (_, i) => `0x${(i + 1).toString(16).padStart(40, "0")},1`,
    ).join("\n");
    const { errors } = parsePayrollCsv(rows);
    assert.match(errors[errors.length - 1], /batch cap of 20/);
  });
});

void describe("base units", () => {
  void it("converts exactly at 6 decimals", () => {
    assert.equal(toBaseUnits("1"), 1_000_000n);
    assert.equal(toBaseUnits("1250.50"), 1_250_500_000n);
    assert.equal(toBaseUnits("0.000001"), 1n);
    assert.equal(fromBaseUnits(1_250_500_000n), "1,250.50");
    assert.equal(fromBaseUnits(0n), "0.00");
    // Display rounds half up to cents, never truncates a cent away.
    assert.equal(fromBaseUnits(249_999_999n), "250.00");
    assert.equal(fromBaseUnits(1_985_025_000n), "1,985.03");
    assert.equal(fromBaseUnits(1_985_024_999n), "1,985.02");
  });
});
