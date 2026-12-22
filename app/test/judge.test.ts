// The judge page has no build step, so its addresses and hashes are typed in.
// This keeps them equal to the deployment records.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const src = read("landing/judge/checks.js");
const vault = JSON.parse(read("contracts/deployments/venus-vault.json"));
const records = ["venus-testnet", "venus-vault", "venus-share"].map((f) => read(`contracts/deployments/${f}.json`)).join("").toLowerCase();

test("every transaction on the judge page is in a deployment record", () => {
  // VENUS_MINT and VENUS_REDEEM are event signatures, not transactions.
  const hashes = src.replace(/VENUS_(MINT|REDEEM) = .*/g, "").match(/0x[0-9a-f]{64}/g) ?? [];
  assert.equal(hashes.length, 10);
  for (const h of hashes) assert.ok(records.includes(h), h);
});

test("the judge page checks all four recorded contracts", () => {
  for (const c of Object.values(vault.contracts) as { address: string }[]) assert.ok(src.includes(c.address.toLowerCase()), c.address);
});

test("transactions on the home page are in a deployment record", () => {
  const hashes = read("landing/index.html").match(/0x[0-9a-f]{64}/g) ?? [];
  assert.ok(hashes.length >= 7);
  for (const h of hashes) assert.ok(records.includes(h), h);
});
