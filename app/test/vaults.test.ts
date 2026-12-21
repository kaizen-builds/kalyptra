import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { keccak256, stringToHex } from "viem";

import { MAX_POSITION, VAULTS, YEAR, exitBreakdown, exitCheck, exitQuote, gateCheck, lockLabel, pct, quote, runDeposit, strategyCommitment } from "../src/lib/vaults.ts";

const U = 1_000_000n;

void describe("yield gate catalogue", () => {
  void it("every vault is labelled as a mock and its terms are inside the contract's bounds", () => {
    for (const v of VAULTS) {
      assert.match(v.risks[0], /^Mock strategy/);
      assert.match(v.composition, /MOCK/);
      assert.ok(v.publicBuckets.every((b) => b.includes("(mock)")));
      assert.ok(v.apyBps <= 5_000 && v.entryFeeBps <= 1_000 && v.exitFeeBps <= 1_000);
      assert.ok(v.lockSeconds <= YEAR);
      assert.ok(v.name.length > 0 && v.name.length <= 40);
      assert.ok(v.minTicket >= 0n && v.minTicket <= 1_000_000n * 1_000_000n);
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

  void it("exit breakdown separates yield due, paid and forfeited", () => {
    const short = exitBreakdown({ apyBps: 1_000, exitFeeBps: 100 }, 1_000n * U, YEAR, false);
    assert.equal(short.principal, 1_000n * U);
    assert.equal(short.yieldDue, 100n * U);
    assert.equal(short.yieldPaid, 0n);
    assert.equal(short.yieldForfeited, 100n * U);
    assert.equal(short.exitFee, 10n * U);
    assert.equal(short.payout, 990n * U);
    const covered = exitBreakdown({ apyBps: 1_000, exitFeeBps: 100 }, 1_000n * U, YEAR, true);
    assert.equal(covered.yieldPaid, 100n * U);
    assert.equal(covered.yieldForfeited, 0n);
    assert.equal(covered.payout, 1_089n * U);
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

void describe("runDeposit: every check, public ones revert, encrypted ones move 0 or refund", () => {
  const U = 1_000_000n;
  const [hestia, ploutos] = VAULTS;
  const base = { paused: false, eligible: true, balance: 5_000n * U, position: 0n };
  void it("paused and not eligible revert with the contract's errors", () => {
    assert.match(runDeposit(ploutos, { ...base, paused: true }, 2_000n * U).reverted!.error, /VaultPaused/);
    assert.match(runDeposit(ploutos, { ...base, eligible: false }, 2_000n * U).reverted!.error, /NotEligible/);
    assert.equal(runDeposit(hestia, { ...base, eligible: false }, 20n * U).reverted, null);
  });
  void it("a public refusal still lists all five checks, the rest not reached", () => {
    for (const s of [{ ...base, paused: true }, { ...base, eligible: false }]) {
      const r = runDeposit(ploutos, s, 2_000n * U);
      assert.equal(r.checks.length, 5);
      assert.deepEqual(r.checks.map((c) => c.kind), ["public", "public", "encrypted", "encrypted", "encrypted"]);
      assert.ok(r.checks.some((c) => c.reached === false));
      assert.ok(r.checks.filter((c) => c.reached === false).every((c) => /Not reached/.test(c.detail)));
    }
  });
  void it("under the minimum ticket: no revert, nothing kept", () => {
    const r = runDeposit(ploutos, base, 999n * U);
    assert.equal(r.reverted, null);
    assert.equal(r.kept, 0n);
    assert.equal(r.checks.find((c) => c.name.startsWith("At least"))!.pass, false);
  });
  void it("more than you hold moves 0, and only the balance check fails", () => {
    const r = runDeposit(ploutos, { ...base, balance: 1_500n * U }, 2_000n * U);
    assert.equal(r.kept, 0n);
    assert.deepEqual(r.checks.filter((c) => !c.pass).map((c) => c.name), ["You hold the amount"]);
    assert.equal(r.checks.find((c) => c.name.startsWith("At least"))!.pass, true);
  });
  void it("checks grade the typed amount: 999,999 passes the minimum, fails the balance", () => {
    const r = runDeposit(hestia, { ...base, balance: 2_780n * U, position: 1_500n * U }, 999_999n * U);
    assert.equal(r.kept, 0n);
    assert.equal(r.checks.find((c) => c.name.startsWith("At least"))!.pass, true);
    assert.equal(r.checks.find((c) => c.name === "You hold the amount")!.pass, false);
  });
  void it("over the cap requests 0", () => {
    const r = runDeposit(hestia, { ...base, balance: MAX_POSITION * 2n, position: MAX_POSITION }, 20n * U);
    assert.equal(r.added, 0n);
  });
  void it("a passing deposit keeps the amount and takes the entry fee", () => {
    const r = runDeposit(ploutos, base, 2_000n * U);
    assert.equal(r.kept, 2_000n * U);
    assert.equal(r.entryFee, 5n * U);
    assert.equal(r.added, 1_995n * U);
    assert.ok(r.checks.every((c) => c.pass));
    assert.deepEqual(r.checks.map((c) => c.kind), ["public", "public", "encrypted", "encrypted", "encrypted"]);
  });
});
