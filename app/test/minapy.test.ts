import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_APY_CHOICES, VAULTS, belowMinApy, minApyCheck, readMinApy } from "../src/lib/vaults.ts";

const byName = (n: string) => VAULTS.find((v) => v.name === n)!;

test("no minimum refuses nothing", () => {
  for (const v of VAULTS) assert.equal(belowMinApy(v, 0), false);
});
test("8% minimum refuses Hestia (4.80%) only", () => {
  assert.equal(belowMinApy(byName("Hestia"), 800), true);
  assert.equal(belowMinApy(byName("Ploutos"), 800), false);
  assert.equal(belowMinApy(byName("Hermes"), 800), false);
});
test("a vault exactly at the minimum is allowed", () => {
  assert.equal(belowMinApy({ apyBps: 1000 }, 1000), false);
});
test("stored minimum is read back only if it is one of the choices", () => {
  const store = (v: string | null) => ({ getItem: () => v });
  assert.equal(readMinApy(store("800")), 800);
  assert.equal(readMinApy(store("123")), 0);
  assert.equal(readMinApy(store(null)), 0);
  assert.equal(readMinApy(undefined), 0);
  assert.deepEqual([...MIN_APY_CHOICES], [0, 500, 800, 1000]);
});

test("minimum APY is a browser check row that fails below the minimum", () => {
  const fail = minApyCheck(byName("Hestia"), 800);
  assert.equal(fail.kind, "browser");
  assert.equal(fail.pass, false);
  assert.match(fail.name, /Your minimum APY \(8%\)/);
  assert.equal(minApyCheck(byName("Ploutos"), 800).pass, true);
  assert.equal(minApyCheck(byName("Hestia"), 0).pass, true);
});
