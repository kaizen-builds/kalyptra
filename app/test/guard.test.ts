import { test } from "node:test";
import assert from "node:assert/strict";

import {
  VAULTS,
  MAX_POSITION,
  depositGuard,
  reserveWarning,
} from "../src/lib/vaults.ts";
import { untilLabel } from "../src/lib/time.ts";

const hestia = VAULTS[0]!;
const u = (n: number) => BigInt(n) * 1_000_000n;

test("blocks more than the private balance", () => {
  const g = depositGuard(hestia, u(999_999), {
    balance: u(4_280),
    position: 0n,
  });
  assert.match(g.block ?? "", /More than your private balance\./);
  assert.doesNotMatch(g.block ?? "", /4,280/); // sealed balance must not leak in the error
});
test("blocks over the position cap, counting the position already held", () => {
  assert.match(
    depositGuard(hestia, MAX_POSITION + 1n, { balance: null, position: 0n })
      .block ?? "",
    /position cap/,
  );
  assert.match(
    depositGuard(hestia, u(10), { balance: null, position: MAX_POSITION })
      .block ?? "",
    /position cap/,
  );
});
test("blocks under the minimum, so review never promises an addition", () => {
  const g = depositGuard(hestia, u(5), { balance: u(100), position: 0n });
  assert.match(g.block ?? "", /Under the 10 cUSDC minimum\. Nothing is added/);
  assert.equal(g.warn, null);
});
test("can't check a hidden balance, so it doesn't block on it", () => {
  assert.deepEqual(
    depositGuard(hestia, u(999_999), { balance: null, position: 0n }),
    { block: null, warn: null },
  );
});
test("passes a normal deposit", () => {
  assert.deepEqual(
    depositGuard(hestia, u(500), { balance: u(4_280), position: 0n }),
    { block: null, warn: null },
  );
});

test("is silent when a year of yield fits the funded reserve", () => {
  assert.equal(reserveWarning(hestia, u(500), u(500)), null);
});
test("warns when a year of yield is more than the funded reserve", () => {
  assert.match(
    reserveWarning(hestia, u(999_999), u(500)) ?? "",
    /47,999.95 cUSDC.*initially funded 500 cUSDC.*not a live balance/,
  );
});

test("reads like a person", () => {
  assert.equal(untilLabel(100, 100), "now");
  assert.equal(untilLabel(130, 100), "in under a minute");
  assert.equal(untilLabel(100 + 23 * 3600 + 10 * 60, 100), "in 23 h 10 min");
  assert.equal(untilLabel(100 + 2 * 86_400 + 4 * 3600, 100), "in 2 days 4 h");
});
