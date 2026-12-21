import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { keccak256 } from "viem";

import { parsePayrollCsv, toBaseUnits } from "../src/lib/csv.ts";
import { claimFromLink, payrollRunId } from "../src/lib/ids.ts";

const EMP = "0x830B33460dFBa6105A1753a5B7B8bD5DF39216a6";
const A = "0x1111111111111111111111111111111111111111";
const B = "0x2222222222222222222222222222222222222222";
const lines = (csv: string) =>
  parsePayrollCsv(csv).lines.map((l) => ({ address: l.address, amount: toBaseUnits(l.amount) }));

void describe("payrollRunId", () => {
  const base = payrollRunId(EMP, "December 2026", lines(`${A},100\n${B},150`));

  void it("is the same for the same employer, period and list, so a second press is refused", () => {
    assert.equal(payrollRunId(EMP, "December 2026", lines(`${A},100\n${B},150`)), base);
  });

  void it("ignores case, spacing and how an amount is written", () => {
    assert.equal(payrollRunId(EMP, "  december   2026 ", lines(`${A.toUpperCase().replace("0X", "0x")},100.00\n${B},150,Ben`)), base);
  });

  void it("changes with the period, an amount, a person or the employer", () => {
    assert.notEqual(payrollRunId(EMP, "January 2027", lines(`${A},100\n${B},150`)), base);
    assert.notEqual(payrollRunId(EMP, "December 2026", lines(`${A},100\n${B},151`)), base);
    assert.notEqual(payrollRunId(EMP, "December 2026", lines(`${A},100`)), base);
    assert.notEqual(payrollRunId(A, "December 2026", lines(`${A},100\n${B},150`)), base);
  });
});

void describe("claimFromLink", () => {
  const secret = `0x${"ab".repeat(32)}` as const;
  const key = `0x${"cd".repeat(32)}`;

  void it("reads the secret from a whole link and derives the vault's claim id", () => {
    const got = claimFromLink(`https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/#/claim?secret=${secret}&key=${key}`);
    assert.deepEqual(got, { secret, claimId: keccak256(secret) });
  });

  void it("accepts the bare secret", () => {
    assert.equal(claimFromLink(` ${secret} `)?.claimId, keccak256(secret));
  });

  void it("rejects anything else", () => {
    assert.equal(claimFromLink(""), null);
    assert.equal(claimFromLink("https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/#/claim?secret=0x1234"), null);
    assert.equal(claimFromLink(`secret=${secret}extra`), null);
  });
});
