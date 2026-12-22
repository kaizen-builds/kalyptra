import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fromBaseUnits, toBaseUnits } from "../src/lib/amount.ts";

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
