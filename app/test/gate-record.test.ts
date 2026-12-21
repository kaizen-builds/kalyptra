// The app carries the deployed gate's terms and transaction hashes as code.
// This checks them against contracts/deployments/yield-gate.json, so the app
// can't drift from what is on chain (evidence/verify-gate.mjs checks the json).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { GATE_EVIDENCE, VENUS_TESTNET } from "../src/lib/gate-evidence.ts";
import { DEMO_AUDITOR, VAULTS, strategyCommitment } from "../src/lib/vaults.ts";

const rec = JSON.parse(readFileSync(new URL("../../contracts/deployments/yield-gate.json", import.meta.url), "utf8"));
const cfg = readFileSync(new URL("../src/lib/config.ts", import.meta.url), "utf8");

describe("app matches the yield-gate deployment record", () => {
  it("gate address and deploy block", () => {
    assert.ok(cfg.toLowerCase().includes(rec.gate.toLowerCase()), "GATE_ADDRESS default");
    assert.ok(cfg.includes(String(rec.deployBlock)), "GATE_DEPLOY_BLOCK");
    assert.equal(DEMO_AUDITOR.toLowerCase(), rec.auditor.toLowerCase());
  });
  it("catalogue terms equal the on-chain terms", () => {
    for (const v of VAULTS) {
      const r = rec.vaults.find((x: { name: string }) => x.name === v.name);
      assert.ok(r, `${v.name} in record`);
      assert.equal(r.id, v.id, `${v.name} id`);
      const t = r.terms;
      assert.equal(["Low", "Medium", "High"][t.risk], v.risk, `${v.name} risk`);
      assert.equal(t.apyBps, v.apyBps, `${v.name} apy`);
      assert.equal(t.lockSeconds, v.lockSeconds, `${v.name} lock`);
      assert.equal(t.entryFeeBps, v.entryFeeBps, `${v.name} entry fee`);
      assert.equal(t.exitFeeBps, v.exitFeeBps, `${v.name} exit fee`);
      assert.equal(t.gated, v.gated, `${v.name} gated`);
      assert.equal(BigInt(t.minTicket), v.minTicket, `${v.name} min`);
      const zero = "0x0000000000000000000000000000000000000000";
      assert.equal(strategyCommitment(v.composition), t.strategyCommitment, `${v.name} strategy hash`);
      assert.equal((v.auditor?.address ?? zero).toLowerCase(), t.auditor.toLowerCase(), `${v.name} auditor`);
    }
  });
  it("evidence hashes equal the record", () => {
    assert.equal(GATE_EVIDENCE.deployTx, rec.deployTx);
    assert.equal(GATE_EVIDENCE.curator.toLowerCase(), rec.curator.toLowerCase());
    for (const e of GATE_EVIDENCE.vaults) {
      const r = rec.vaults.find((x: { name: string }) => x.name === e.name);
      assert.equal(e.createTx, r.createTx, `${e.name} create`);
      assert.equal(e.reserveTx, r.reserveTx, `${e.name} reserve`);
      assert.equal(e.reserveFunded, BigInt(r.reserveFunded), `${e.name} reserve amount`);
    }
    const all = JSON.stringify(rec).toLowerCase();
    for (const p of GATE_EVIDENCE.proof) if (p.tx) assert.ok(all.includes(p.tx.toLowerCase()), `${p.step} tx in record`);
  });
  it("Venus testnet receipts equal their record", () => {
    const vn = JSON.parse(readFileSync(new URL("../../contracts/deployments/venus-testnet.json", import.meta.url), "utf8"));
    assert.equal(VENUS_TESTNET.vUSDT, vn.vUSDT);
    const txs = vn.steps.map((x: { tx: string }) => x.tx);
    assert.ok(txs.includes(VENUS_TESTNET.supplyTx) && txs.includes(VENUS_TESTNET.redeemTx));
  });
});
