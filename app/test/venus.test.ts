import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  CANCELED, DISPATCHED, FINALIZED, PENDING, VENUS,
  countdown, fromAsset, sharesToU, stage, supplyApy, toAsset, uToShares,
} from "../src/lib/venus.ts";

const RATE = 10004407044991455730839619605n; // read from vU on 21 Dec 2026
const record = new URL("../../contracts/deployments/venus-vault.json", import.meta.url);

describe("Venus vault", () => {
  it("uses the recorded contracts", () => {
    assert.ok(existsSync(record), "contracts/deployments/venus-vault.json is missing");
    const text = readFileSync(record, "utf8").toLowerCase();
    for (const a of [VENUS.asset, VENUS.vToken, VENUS.cU, VENUS.cvU, VENUS.deposit, VENUS.redeem])
      assert.ok(text.includes(a.toLowerCase()), a);
  });
  it("walks a batch from open to done", () => {
    assert.equal(stage(PENDING, 0, 100), "open", "nobody in yet, so no closing time");
    assert.equal(stage(PENDING, 200, 199), "open");
    assert.equal(stage(PENDING, 200, 200), "ready");
    assert.equal(stage(DISPATCHED, 200, 300), "closed");
    assert.equal(stage(FINALIZED, 200, 300), "claim");
    assert.equal(stage(CANCELED, 200, 300), "canceled");
    assert.equal(stage(FINALIZED, 200, 300, true), "done");
    assert.equal(stage(DISPATCHED, 200, 300, true), "closed", "nothing to claim before it settles");
  });
  it("converts between U and Venus shares without giving anything away", () => {
    assert.equal(fromAsset(toAsset(100_000_000n)), 100_000_000n);
    const held = 99_955_949n; // cvU for about 100 U
    const worth = sharesToU(held, RATE);
    assert.ok(worth > 99_990_000n && worth <= 100_000_000n, String(worth));
    const some = uToShares(50_000_000n, RATE, held);
    assert.ok(sharesToU(some, RATE) >= 50_000_000n - 1n && some < held);
    assert.equal(uToShares(10n ** 12n, RATE, held), held, "never more than is held");
    assert.equal(uToShares(1n, 0n, held), 0n);
  });
  it("turns the rate per block into a yearly rate", () => {
    assert.equal(supplyApy(394309807n).toFixed(2), "2.76");
  });
  it("counts down", () => {
    assert.deepEqual([countdown(65), countdown(0), countdown(-5), countdown(600)], ["1:05", "0:00", "0:00", "10:00"]);
  });
});
