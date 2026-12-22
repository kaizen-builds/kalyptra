import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { RUN, SHARE } from "../src/lib/proof.ts";

const rec = (f: string) => JSON.parse(readFileSync(new URL(`../../contracts/deployments/${f}`, import.meta.url), "utf8"));
const v = rec("venus-vault.json").run, s = rec("venus-share.json").steps;
const u = (x: string) => String(Number(x) / 1e6);

test("the Proof page shows the recorded run", () => {
  assert.deepEqual([RUN.a.join, RUN.b.join, RUN.settle, RUN.a.claim, RUN.b.claim],
    ["A-join", "B-join", "deposit-settle", "A-exit-claim", "B-exit-claim"].map((k) => v.steps[k].tx));
  assert.deepEqual([RUN.a.in, RUN.b.in, RUN.total], [v.deposits.A, v.deposits.B, v.steps["deposit-settle"].total].map(u));
  assert.deepEqual([RUN.a.out, RUN.b.out], [u(v.steps["A-exit-claim"].received), u(v.steps["B-exit-claim"].received)]);
  assert.match(v.steps["not-readable"].refused, /NotEntitled/);
});

test("the Proof page shows the recorded sharing, and it went as told", () => {
  assert.deepEqual([SHARE.grant, SHARE.revoke], [s.share.tx, s.revoke.tx]);
  assert.equal(s["reader-before"].ok, false);
  assert.equal(s["reader-reads"].shares, s["A-reads"].shares);
  assert.equal(s["reader-after"].ok, false);
});
