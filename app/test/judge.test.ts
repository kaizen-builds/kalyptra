// The judge page has no build step, so its hashes are typed in. This keeps them
// equal to the deployment records.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { toFunctionSelector } from "viem";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const src = read("landing/judge/checks.js");
const gate = JSON.parse(read("contracts/deployments/yield-gate.json"));
const records = ["yield-gate", "app-run", "venus-testnet", "venus-vault", "delegation-testnet"]
  .map((f) => read(`contracts/deployments/${f}.json`))
  .join("")
  .toLowerCase();

describe("judge page", () => {
  it("every transaction hash is in a deployment record", () => {
    // VENUS_MINT is an event signature, not a transaction.
    const hashes = src.replace(/VENUS_MINT = .*/, "").match(/0x[0-9a-f]{64}/g) ?? [];
    assert.equal(hashes.length, 12);
    for (const h of hashes) assert.ok(records.includes(h), h);
  });
  it("checks the recorded contract and the right refusal", () => {
    assert.ok(src.includes(`GATE = "${gate.gate.toLowerCase()}"`));
    assert.ok(src.includes(`NOT_ELIGIBLE = "${toFunctionSelector("NotEligible(uint256,address)")}"`));
  });
});
