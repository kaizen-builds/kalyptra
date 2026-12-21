import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { initialMode, modeSearch } from "../src/lib/mode.ts";

void describe("app mode persistence", () => {
  void it("sample survives reload from session storage or the URL", () => {
    assert.equal(initialMode("", "#/portfolio", "sample"), "sample");
    assert.equal(initialMode("?sample=1", "#/vaults", null), "sample");
    assert.equal(initialMode("", "#/vaults", null), "live");
  });

  void it("claim links override stored sample mode", () => {
    assert.equal(initialMode("?sample=1", "#/claim/abc", "sample"), "live");
    assert.equal(initialMode("", "#/claim/abc?sample=1", null), "sample");
  });

  void it("mode is written into and removed from the URL", () => {
    assert.equal(modeSearch("?intro=1", "sample"), "?intro=1&sample=1");
    assert.equal(modeSearch("?intro=1&sample=1", "live"), "?intro=1");
  });
});
