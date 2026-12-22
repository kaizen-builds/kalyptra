import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { initialMode, modeSearch } from "../src/lib/mode.ts";

void describe("app mode persistence", () => {
  void it("the address alone decides, so a plain link never opens the sample", () => {
    assert.equal(initialMode("?sample=1"), "sample");
    assert.equal(initialMode(""), "live");
  });

  void it("mode is written into and removed from the URL", () => {
    assert.equal(modeSearch("?intro=1", "sample"), "?intro=1&sample=1");
    assert.equal(modeSearch("?intro=1&sample=1", "live"), "?intro=1");
  });
});
