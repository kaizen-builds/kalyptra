import assert from "node:assert/strict";
import { test } from "node:test";

import { addShared, dropShared, readShared, whenTz } from "../src/lib/shares.ts";

const ME = `0x${"a".repeat(40)}`, X = `0x${"b".repeat(40)}`, Y = `0x${"c".repeat(40)}`;
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

test("the shared list keeps one row per address, newest first, per wallet", () => {
  const s = store();
  addShared(s, ME, X); addShared(s, ME, Y); addShared(s, ME, X.toUpperCase().replace("0X", "0x"));
  assert.deepEqual(readShared(s, ME).map((a) => a.toLowerCase()), [X, Y]);
  assert.deepEqual(readShared(s, X), []);
  assert.deepEqual(dropShared(s, ME, X).map((a) => a.toLowerCase()), [Y]);
});

test("bad or blocked storage gives an empty list, never a crash", () => {
  assert.deepEqual(readShared({ getItem: () => "{", setItem: () => undefined }, ME), []);
  assert.deepEqual(readShared({ getItem: () => '["<b>",7]', setItem: () => undefined }, ME), []);
  assert.deepEqual(readShared(undefined, ME), []);
  assert.deepEqual(addShared({ getItem: () => null, setItem: () => { throw new Error("full"); } }, ME, X), [X]);
});

test("an access with no end does not break the date", () => {
  assert.equal(whenTz(Number(2n ** 64n - 1n)), "no end date");
  assert.match(whenTz(1_797_908_279), /2026/);
});
