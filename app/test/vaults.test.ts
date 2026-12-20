import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { keccak256, stringToHex } from "viem";

import { VAULTS, YEAR, exitCheck, exitQuote, gateCheck, lockLabel, pct, quote, strategyCommitment } from "../src/lib/vaults.ts";

const U = 1_000_000n;

void describe("yield gate catalogue", () => {
  void it("every vault is labelled as a mock and its terms are inside the contract's bounds", () => {
    for (const v of VAULTS) {
      assert.match(v.tagline, /Mock strategy/);
      assert.match(v.composition, /MOCK/);
      assert.ok(v.publicBuckets.every((b) => b.includes("(mock)")));
      assert.ok(v.apyBps <= 5_000 && v.entryFeeBps <= 1_000 && v.exitFeeBps <= 1_000);
      assert.ok(v.lockSeconds <= YEAR);
      assert.ok(v.name.length > 0 && v.name.length <= 40);
    }
  });

  void it("the commitment is keccak256 of the composition, and one changed character breaks it", () => {
    const v = VAULTS[1];
    assert.equal(strategyCommitment(v.composition), keccak256(stringToHex(v.composition)));
    assert.notEqual(strategyCommitment(v.composition.replace("55%", "56%")), strategyCommitment(v.composition));
  });

  void it("public buckets never carry the hidden weights", () => {
    for (const v of VAULTS) for (const b of v.publicBuckets) assert.doesNotMatch(b, /\d+%/);
  });

  void it("labels", () => {
    assert.equal(pct(480), "4.80%");
    assert.equal(pct(1400), "14%");
    assert.equal(lockLabel(86_400), "1 day");
    assert.equal(lockLabel(30 * 86_400), "30 days");
  });
});

void describe("quote: same maths as KalyptraYieldGate", () => {
  void it("matches the contract test: 100,000 at 50% for 2 days, 0.5% exit fee", () => {
    const q = quote({ apyBps: 5_000, entryFeeBps: 0, exitFeeBps: 50 }, 100_000n * U, 2 * 86_400);
    const due = (100_000n * U * ((5_000n * 100n * 172_800n) / 31_536_000n)) / 1_000_000n;
    assert.equal(q.yieldDue, due);
    const gross = 100_000n * U + due;
    assert.equal(q.exitFee, (gross * 50n) / 10_000n);
    assert.equal(q.payout, gross - q.exitFee);
  });

  void it("entry fee comes off first; yield is capped at one year", () => {
    const q = quote({ apyBps: 1_000, entryFeeBps: 100, exitFeeBps: 0 }, 200n * U, 0);
    assert.equal(q.entryFee, 2n * U);
    assert.equal(q.position, 198n * U);
    assert.equal(q.payout, 198n * U);
    const oneYear = exitQuote({ apyBps: 1_000, exitFeeBps: 0 }, 100n * U, YEAR, true);
    const twoYears = exitQuote({ apyBps: 1_000, exitFeeBps: 0 }, 100n * U, 2 * YEAR, true);
    assert.equal(oneYear.yieldDue, 10n * U);
    assert.equal(twoYears.yieldDue, oneYear.yieldDue);
  });

  void it("a reserve that can't cover the yield pays principal and 0 yield", () => {
    const r = exitQuote({ apyBps: 2_000, exitFeeBps: 0 }, 1_000n * U, YEAR, false);
    assert.equal(r.yieldDue, 0n);
    assert.equal(r.payout, 1_000n * U);
  });
});

void describe("gate and exit checks: same order as the contract", () => {
  const ploutos = VAULTS[1];
  void it("unknown, then paused, then not eligible", () => {
    assert.match(gateCheck(ploutos, { exists: false, paused: true, eligible: false })!.error, /UnknownVault/);
    assert.match(gateCheck(ploutos, { exists: true, paused: true, eligible: false })!.error, /VaultPaused/);
    assert.match(gateCheck(ploutos, { exists: true, paused: false, eligible: false })!.error, /NotEligible/);
    assert.equal(gateCheck(ploutos, { exists: true, paused: false, eligible: true }), null);
    assert.equal(gateCheck(VAULTS[0], { exists: true, paused: false, eligible: false }), null);
  });

  void it("exit is locked until the last deposit plus the lock", () => {
    assert.match(exitCheck(1_000, 86_400, 1_000 + 86_399)!.error, /Locked\(87400\)/);
    assert.equal(exitCheck(1_000, 86_400, 1_000 + 86_400), null);
  });
});
