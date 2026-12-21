import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { addReceipt, mergeActivity, readReceipts } from "../src/lib/receipts.ts";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const A = "0xF0e2EBE14b7e8F8b74C6f5A982D647BA6fD072Ae";
const tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;

void describe("receipts", () => {
  void it("keeps receipts per wallet, newest first, without duplicates", () => {
    const s = mem();
    addReceipt(s, A, { tx: tx(1), vaultId: 0, what: "Deposit", at: 1 });
    addReceipt(s, A, { tx: tx(2), vaultId: 0, what: "Exit", at: 2 });
    addReceipt(s, A, { tx: tx(1), vaultId: 0, what: "Deposit", at: 1 });
    assert.deepEqual(readReceipts(s, A.toLowerCase()).map((r) => r.tx), [tx(1), tx(2)]);
    assert.deepEqual(readReceipts(s, "0x0000000000000000000000000000000000000001"), []);
  });
  void it("never stores an amount", () => {
    const s = mem();
    addReceipt(s, A, { tx: tx(3), vaultId: 1, what: "Deposit", at: 3 });
    assert.deepEqual(Object.keys(JSON.parse([...s.m.values()][0])[0]).sort(), ["at", "tx", "vaultId", "what"]);
  });
  void it("survives junk in storage", () => {
    const s = mem();
    s.setItem(`kal.receipts.${A.toLowerCase()}`, "{not json");
    assert.deepEqual(readReceipts(s, A), []);
  });
  void it("merges events and receipts once per transaction", () => {
    const merged = mergeActivity([{ tx: tx(1).toUpperCase().replace("0X", "0x") }], [
      { tx: tx(1), vaultId: 0, what: "Deposit", at: 1 },
      { tx: tx(2), vaultId: 0, what: "Exit", at: 2 },
    ]);
    assert.equal(merged.length, 2);
  });
});
