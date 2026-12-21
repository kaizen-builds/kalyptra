#!/usr/bin/env node
// Re-checks every on-chain claim about the yield vaults (LatticeYieldGate)
// from a public BSC testnet RPC. No keys, no wallet, no installs: Node 22+.
//
//   node evidence/verify-gate.mjs            print each check, exit 1 on any FAIL
//   node evidence/verify-gate.mjs --readme   also rewrite the "gate-measured" block in README.md
//
// RPC: set RPC_BSC_TESTNET to use your own node. Behind an HTTPS proxy, run
// with NODE_USE_ENV_PROXY=1.
//
// Source of every address and hash: contracts/deployments/yield-gate.json.
// What is checked here, and what is only recorded: docs/verify.md.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const G = JSON.parse(readFileSync(join(ROOT, "contracts/deployments/yield-gate.json"), "utf8"));
const RPCS = process.env.RPC_BSC_TESTNET
  ? [process.env.RPC_BSC_TESTNET]
  : ["https://bsc-testnet.bnbchain.org", "https://data-seed-prebsc-1-s1.bnbchain.org:8545"];

// keccak256 of each signature (checked against viem in app/test/evidence.test.ts).
const TOPIC = {
  VaultCreated: "0x6f04fafecd1ccd3265f1ceb51204d76082eeffe5b12d992f83c8dbe2343c3f05",
  GateDeposited: "0x21d3f238b5a9e25ffc48b8320bc1d58882b1d90d0b4fcc7ba9707e3aebfedf16",
  Exited: "0xb88cfc39c7cd67fce34b4637bafd172fa58bb330512590986623924d1630586f",
  ReserveFunded: "0x509d2bd1e6158bdd988a15a714c39e9ed37e18519f1cc56bd8b260967964a5e9",
};
const SEL = {
  token: "0xfc0c546a",
  vaultCount: "0xa7c6a100",
  getVault: "0x9403b634",
  isEligible: "0x592e0e00",
  gateDeposit: "0x2b681307",
  gateExit: "0x7f8661a1",
  NotEligible: "0x6fc842cf",
  NoPosition: "0xabf0f034",
};

// ------------------------------------------------------------------ helpers

let rpcId = 0;
async function rpc(method, params) {
  let last;
  for (const url of RPCS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
        });
        const body = await res.json();
        if (body.error) {
          const e = new Error(`${method}: ${body.error.message}`);
          e.data = body.error.data;
          throw e;
        }
        return body.result;
      } catch (e) {
        if (e.data !== undefined) throw e; // a revert is an answer, not a network error
        last = e;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }
  throw last;
}

const lc = (s) => (s ?? "").toLowerCase();
const word = (hex, i) => hex.slice(2 + i * 64, 2 + (i + 1) * 64);
const wordInt = (w) => BigInt("0x" + w);
const wordAddr = (w) => "0x" + w.slice(24);
const pad = (v) => (typeof v === "bigint" ? v.toString(16) : v.replace(/^0x/, "").toLowerCase()).padStart(64, "0");
const call = (to, data, from) => rpc("eth_call", [{ to, data, ...(from ? { from } : {}) }, "latest"]);
const cusdc = (v) => `${(Number(v) / 1e6).toLocaleString("en-US")} cUSDC`;

let passed = 0;
let failed = 0;
function check(ok, label, detail = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${label}${detail ? `: ${detail}` : ""}`);
}
function section(name) {
  console.log(`\n${name}`);
}

const GATE = lc(G.gate);
const TOKEN = lc(G.token);
const step = (name) => G.liveRun.steps.find((s) => s.step === name);
const vaultByName = (n) => G.vaults.find((v) => v.name === n);

const receipts = new Map();
const txs = new Map();
const blocks = new Map();
async function load(hash) {
  if (!receipts.has(hash)) {
    const [r, t] = await Promise.all([rpc("eth_getTransactionReceipt", [hash]), rpc("eth_getTransactionByHash", [hash])]);
    receipts.set(hash, r);
    txs.set(hash, t);
    if (r && !blocks.has(r.blockNumber)) blocks.set(r.blockNumber, await rpc("eth_getBlockByNumber", [r.blockNumber, false]));
  }
  return receipts.get(hash);
}
const timeOf = (hash) => Number(BigInt(blocks.get(receipts.get(hash).blockNumber).timestamp));
const gateLogs = (r, topic0) => r.logs.filter((l) => lc(l.address) === GATE && lc(l.topics[0]) === topic0);

// getVault returns (Terms terms, address curator, bool paused, uint32 depositors)
// where Terms starts with a string, so both tuples are dynamic.
function decodeVault(hex) {
  const at = (byteOffset) => Number(byteOffset) / 32;
  const outer = at(wordInt(word(hex, 0)));
  const termsAt = outer + at(wordInt(word(hex, outer)));
  const w = (i) => word(hex, termsAt + i);
  const nameAt = termsAt + at(wordInt(w(0)));
  const nameLen = Number(wordInt(word(hex, nameAt)));
  const nameHex = hex.slice(2 + (nameAt + 1) * 64, 2 + (nameAt + 1) * 64 + nameLen * 2);
  return {
    name: Buffer.from(nameHex, "hex").toString("utf8"),
    apyBps: Number(wordInt(w(1))),
    risk: Number(wordInt(w(2))),
    lockSeconds: Number(wordInt(w(3))),
    entryFeeBps: Number(wordInt(w(4))),
    exitFeeBps: Number(wordInt(w(5))),
    gated: wordInt(w(6)) === 1n,
    auditor: lc(wordAddr(w(7))),
    strategyCommitment: "0x" + w(8),
    minTicket: wordInt(w(9)),
    curator: lc(wordAddr(word(hex, outer + 1))),
    paused: wordInt(word(hex, outer + 2)) === 1n,
    depositors: Number(wordInt(word(hex, outer + 3))),
  };
}

// The revert selector a call returns now, or null if it does not revert.
async function revertOf(to, data, from) {
  try {
    await call(to, data, from);
    return null;
  } catch (e) {
    return typeof e.data === "string" ? e.data.slice(0, 10) : "unknown";
  }
}

// ----------------------------------------------------------------- the checks

section("The gate contract");
const code = await rpc("eth_getCode", [GATE, "latest"]);
check(code.length > 2, "LatticeYieldGate has code on chain 97", `${(code.length - 2) / 2} bytes at ${G.gate}`);
const dr = await load(G.deployTx);
check(dr.status === "0x1" && lc(dr.contractAddress) === GATE, "deploy transaction created this address", G.deployTx);
check(Number(BigInt(dr.blockNumber)) === G.deployBlock, "deploy block matches the record", String(G.deployBlock));
check(lc(txs.get(G.deployTx).from) === lc(G.curator), "deployed by the curator wallet", G.curator);
check(lc(wordAddr(word(await call(GATE, SEL.token), 0))) === TOKEN, "token() is Zama's cUSDCMock", G.token);
const count = Number(wordInt(word(await call(GATE, SEL.vaultCount), 0)));
check(count === G.vaults.length, "vaultCount() matches the record", String(count));

section("Each vault: terms on chain equal the record");
for (const v of G.vaults) {
  const on = decodeVault(await call(GATE, SEL.getVault + pad(BigInt(v.id))));
  const t = v.terms;
  const same =
    on.name === v.name &&
    on.apyBps === t.apyBps &&
    on.risk === t.risk &&
    on.lockSeconds === t.lockSeconds &&
    on.entryFeeBps === t.entryFeeBps &&
    on.exitFeeBps === t.exitFeeBps &&
    on.gated === t.gated &&
    on.auditor === lc(t.auditor) &&
    lc(on.strategyCommitment) === lc(t.strategyCommitment) &&
    on.minTicket === BigInt(t.minTicket) &&
    on.curator === lc(v.curator);
  check(
    same,
    `${v.id} ${v.name}: terms match`,
    `APY ${t.apyBps / 100}%, lock ${t.lockSeconds}s, fees ${t.entryFeeBps}/${t.exitFeeBps} bps, min ${cusdc(t.minTicket)}, ${t.gated ? "approved only" : "open"}`,
  );
  check(!on.paused, `${v.id} ${v.name}: open for deposits (not paused)`);
  check(on.depositors >= v.depositors, `${v.id} ${v.name}: depositors on chain ≥ recorded`, `${on.depositors} now, ${v.depositors} recorded`);
  const cr = await load(v.createTx);
  const created = gateLogs(cr, TOPIC.VaultCreated).some((l) => wordInt(pad(l.topics[1])) === BigInt(v.id));
  check(cr.status === "0x1" && created, `${v.id} ${v.name}: created by its own VaultCreated event`, v.createTx);
  const rr = await load(v.reserveTx);
  const funded = gateLogs(rr, TOPIC.ReserveFunded).some((l) => wordInt(pad(l.topics[1])) === BigInt(v.id));
  check(rr.status === "0x1" && funded, `${v.id} ${v.name}: reserve funded (ReserveFunded event)`, v.reserveTx);
}

section("The fresh-wallet run, 21 Dec 2026");
const FRESH = lc(G.liveRun.wallets.fresh);
const STRANGER = lc(G.liveRun.wallets.stranger);
const vid = (name) => BigInt(vaultByName(name).id);

async function depositStep(name, vaultName, from) {
  const s = step(name);
  const r = await load(s.tx);
  const t = txs.get(s.tx);
  const ev = gateLogs(r, TOPIC.GateDeposited).some(
    (l) => wordInt(pad(l.topics[1])) === vid(vaultName) && lc(wordAddr(pad(l.topics[2]))) === from,
  );
  const callsDeposit = t.input.startsWith(SEL.gateDeposit) && wordInt(word("0x" + t.input.slice(10), 0)) === vid(vaultName);
  check(r.status === "0x1" && ev && callsDeposit && lc(t.from) === from, `${name}: deposit into ${vaultName} succeeded, Deposited emitted`, s.tx);
}
await depositStep("deposit-under-minimum", "Hestia", FRESH);
await depositStep("deposit-hestia", "Hestia", FRESH);
await depositStep("deposit-ploutos", "Ploutos", FRESH);
await depositStep("deposit-dokime", "Dokime", FRESH);

// Refusal: a stranger into an approved-only vault.
{
  const s = step("refusal-not-eligible");
  const r = await load(s.tx);
  const t = txs.get(s.tx);
  check(r.status === "0x0" && lc(t.from) === STRANGER && t.input.startsWith(SEL.gateDeposit), "refusal-not-eligible: the stranger's deposit reverted", s.tx);
  const sel = await revertOf(GATE, t.input, t.from);
  check(sel === SEL.NotEligible, "replayed now, it still reverts NotEligible", sel ?? "did not revert");
  const ok = wordInt(word(await call(GATE, SEL.isEligible + pad(vid("Ploutos")) + pad(STRANGER)), 0));
  check(ok === 0n, "the stranger is not on Ploutos's approved list");
}
// Refusal: exit before the lock ends.
{
  const s = step("refusal-locked-exit");
  const r = await load(s.tx);
  const t = txs.get(s.tx);
  const lock = vaultByName("Hestia").terms.lockSeconds;
  const since = timeOf(step("deposit-hestia").tx);
  const at = timeOf(s.tx);
  check(r.status === "0x0" && lc(t.from) === FRESH && t.input === SEL.gateExit + pad(vid("Hestia")), "refusal-locked-exit: exit from Hestia reverted", s.tx);
  check(at < since + lock, "it came before the lock ended", `${Math.round((at - since) / 60)} min after the deposit, lock ${lock / 3600} h`);
}
// Refusal: exit with no position.
{
  const s = step("refusal-no-position");
  const r = await load(s.tx);
  const t = txs.get(s.tx);
  check(r.status === "0x0" && lc(t.from) === FRESH && t.input === SEL.gateExit + pad(vid("Hermes")), "refusal-no-position: exit from Hermes reverted", s.tx);
  const sel = await revertOf(GATE, t.input, t.from);
  check(sel === SEL.NoPosition, "replayed now, it still reverts NoPosition", sel ?? "did not revert");
}
// Exit after the lock.
{
  const s = step("exit-dokime");
  const r = await load(s.tx);
  const lock = vaultByName("Dokime").terms.lockSeconds;
  const since = timeOf(step("deposit-dokime").tx);
  const at = timeOf(s.tx);
  const ev = gateLogs(r, TOPIC.Exited).some((l) => wordInt(pad(l.topics[1])) === vid("Dokime") && lc(wordAddr(pad(l.topics[2]))) === FRESH);
  check(r.status === "0x1" && ev, "exit-dokime: exit after the lock succeeded, Exited emitted", s.tx);
  check(at >= since + lock, "it came after the lock ended", `${at - since} s after the deposit, lock ${lock} s`);
}

section("The deposited amounts are not on chain");
// Every place a plaintext amount could leak: calldata, log topics, log data.
const blob = (hash) => {
  const r = receipts.get(hash);
  return [txs.get(hash).input, ...r.logs.flatMap((l) => [...l.topics, l.data])].join("").toLowerCase();
};
const u64 = (v) => BigInt(v).toString(16).padStart(16, "0");
// Zama's executor logs each FHE operation. When one side is a plain number
// (a "scalar"), that number is in the log, followed by a 0x01 scalar flag.
// The deposit compares the encrypted amount with the vault's public minimum,
// so the minimum shows up there whatever was deposited. Strip exactly that
// word, and say how often it was stripped.
function blobWithoutPublicMinimum(hash, minTicket) {
  const r = receipts.get(hash);
  const min = pad(BigInt(minTicket));
  let stripped = 0;
  const parts = [txs.get(hash).input];
  for (const l of r.logs) {
    parts.push(...l.topics);
    const fromGateOrToken = lc(l.address) === GATE || lc(l.address) === TOKEN;
    const words = l.data.slice(2).match(/.{64}/g) ?? [];
    for (let i = 0; i < words.length; i++) {
      if (!fromGateOrToken && words[i] === min && words[i + 1]?.startsWith("01")) {
        stripped++;
        continue;
      }
      parts.push(words[i]);
    }
  }
  return { text: parts.join("").toLowerCase(), stripped };
}
const hidden = [
  ["deposit-under-minimum", 5_000_000n],
  ["deposit-hestia", 500_000_000n],
  ["deposit-ploutos", 1_000_000_000n],
  ["deposit-ploutos", 997_500_000n],
  ["deposit-dokime", 100_000_000n],
];
const vaultOfStep = { "deposit-under-minimum": "Hestia", "deposit-hestia": "Hestia", "deposit-ploutos": "Ploutos", "deposit-dokime": "Dokime" };
for (const [name, amount] of hidden) {
  const min = vaultByName(vaultOfStep[name]).terms.minTicket;
  const { text, stripped } = blobWithoutPublicMinimum(step(name).tx, min);
  const note = stripped ? `; skipped ${stripped} FHE operand equal to the vault's public ${cusdc(min)} minimum` : "";
  check(!text.includes(u64(amount)), `${name}: ${cusdc(amount)} is not in its calldata or logs`, note.slice(2));
}
// Control: the same search does find a number that is public by design,
// Ploutos's minimum ticket (1,000 cUSDC) in the calldata that created it.
check(blob(vaultByName("Ploutos").createTx).includes(u64(1_000_000_000n)), "control: the public 1,000 cUSDC minimum IS found in createVault");

// ------------------------------------------------------- Venus testnet route
// The planned mainnet route, checked on testnet: a plain-USDT supply to
// Venus vUSDT and a full redeem. Not connected to the gate.

{
  const VF = join(ROOT, "contracts/deployments/venus-testnet.json");
  let VN = null;
  try {
    VN = JSON.parse(readFileSync(VF, "utf8"));
  } catch {
    /* no Venus record yet */
  }
  if (VN) {
    section("Venus vUSDT on BSC testnet (a plain, public supply, not connected to the gate)");
    const underlying = wordAddr(word(await call(VN.vUSDT, "0x6f307dc3"), 0)); // underlying()
    check(lc(underlying) === lc(VN.USDT), "vUSDT's underlying() is the recorded test USDT", underlying);
    const listed = await call(VN.comptroller, "0x8e8f294b" + pad(VN.vUSDT)); // markets(address)
    check(wordInt(word(listed, 0)) === 1n, "vUSDT is listed on the Venus comptroller");
    const MINT = "0xa0712d68", REDEEM = "0xdb006a75";
    const wanted = { "get 100 test USDT (allocateTo)": "0x08bca566", "approve vUSDT": "0x095ea7b3", "supply 100 USDT (mint vUSDT)": MINT, "redeem all vUSDT": REDEEM };
    for (const st of VN.steps) {
      const r = await load(st.tx);
      const t = txs.get(st.tx);
      check(r?.status === "0x1" && lc(t.from) === lc(VN.wallet) && t.input.slice(0, 10) === wanted[st.step], `${st.step}: succeeded, from the recorded wallet`, st.tx.slice(0, 12));
    }
    const mintTx = VN.steps.find((x) => x.step.startsWith("supply")).tx;
    const redeemTx = VN.steps.find((x) => x.step.startsWith("redeem")).tx;
    // Venus emits Mint and Redeem events; failure returns an error code without reverting, so check the event.
    const MINT_T = "0xb4c03061fb5b7fed76389d5af8f2e0ddb09f8c70d1333abbb62582835e10accb"; // Mint(address,uint256,uint256,uint256)
    const REDEEM_T = "0xbd5034ffbd47e4e72a94baa2cdb74c6fad73cb3bcdc13036b72ec8306f5a7646"; // Redeem(address,uint256,uint256,uint256)
    check(receipts.get(mintTx).logs.some((l) => lc(l.address) === lc(VN.vUSDT) && lc(l.topics[0]) === MINT_T), "the supply emitted Venus's Mint event");
    check(receipts.get(redeemTx).logs.some((l) => lc(l.address) === lc(VN.vUSDT) && lc(l.topics[0]) === REDEEM_T), "the redeem emitted Venus's Redeem event");
    const rate = BigInt(await call(VN.vUSDT, "0xae9d70b0")); // supplyRatePerBlock()
    console.log(`  info supply rate per block today: ${rate} (this market pays nothing on testnet; the U market below does)`);
  }
}

// ---------------------------------------------------- the Venus vault, batched
// Two wallets deposit encrypted amounts in one batch. Only the total goes to
// Venus. Then both leave the same way. venus-app-run.json is the same loop,
// made in the app with browser wallets.

{
  const read = (f) => {
    try { return JSON.parse(readFileSync(join(ROOT, "contracts/deployments", f), "utf8")); } catch { return null; }
  };
  const V = read("venus-vault.json");
  const VA = read("venus-app-run.json");
  if (V) {
    section("The Venus vault: real interest, encrypted shares");
    const C = V.contracts;
    const S = V.run.steps;
    const addr = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, lc(v.address)]));
    for (const [k, c] of Object.entries(C)) {
      const [has, r] = await Promise.all([rpc("eth_getCode", [c.address, "latest"]), load(c.tx)]);
      check(has.length > 2 && r.status === "0x1" && lc(r.contractAddress) === lc(c.address), `${k} is deployed at the recorded address`, c.address);
    }
    const vU = lc(V.market.vToken);
    const under = async (a) => lc(wordAddr(word(await call(a, "0x6f307dc3"), 0))); // underlying()
    check((await under(vU)) === lc(V.market.asset) && (await under(addr.cvU)) === vU, "cvU wraps Venus's own vU, and vU's underlying is U");
    const JOIN = "0xde642119"; // confidentialTransferAndCall(address,bytes32,bytes,bytes)
    const MINT_T = "0xb4c03061fb5b7fed76389d5af8f2e0ddb09f8c70d1333abbb62582835e10accb";
    const REDEEM_T = "0xbd5034ffbd47e4e72a94baa2cdb74c6fad73cb3bcdc13036b72ec8306f5a7646";
    const U18 = (v) => (BigInt(v) * 10n ** 12n).toString(16).padStart(32, "0");
    const amount = (v) => `${Number(v) / 1e6} U`;
    // One loop: { wallets, deposits, joins, dispatch, settle, total, claims } in and out.
    async function side(tag, x, out) {
      const [batcher, token] = out ? [addr.redeemBatcher, addr.cvU] : [addr.depositBatcher, addr.cU];
      const every = [...x.joins, x.dispatch, x.settle, ...x.claims];
      await Promise.all(every.map(load));
      check(every.every((h) => receipts.get(h)?.status === "0x1"), `${tag}: all ${every.length} transactions succeeded`);
      check(x.joins.every((h) => lc(txs.get(h).to) === token && txs.get(h).input.startsWith(JOIN) && lc(txs.get(h).input).includes(batcher.slice(2))), `${tag}: ${x.joins.length} wallets joined the batch with an encrypted amount`);
      check(receipts.get(x.settle).logs.some((l) => lc(l.address) === vU && lc(l.topics[0]) === (out ? REDEEM_T : MINT_T)), `${tag}: settling it emitted Venus's own ${out ? "Redeem" : "Mint"} event`, x.settle);
      if (x.total) check(blob(x.settle).includes(u64(x.total)), `${tag}: control: the batch total IS public`, `${Number(x.total) / 1e6}`);
    }
    async function deposits(tag, x) {
      x.joins.forEach((h, i) => {
        const d = x.deposits[i];
        const seen = [blob(h), blob(x.settle), blob(x.claims[i])].some((b) => b.includes(u64(d)) || b.includes(U18(d)));
        check(!seen, `${tag}: ${amount(d)} is not in that wallet's deposit, the settlement or the claim`);
      });
    }
    const inn = {
      joins: [S["A-join"].tx, S["B-join"].tx], dispatch: S["deposit-dispatch"].tx, settle: S["deposit-settle"].tx,
      claims: [S["A-claim"].tx, S["B-claim"].tx], total: S["deposit-settle"].total, deposits: [V.run.deposits.A, V.run.deposits.B],
    };
    await side("script, in", inn, false);
    await deposits("script, in", inn);
    await load(S["A-wrap"].tx);
    check(blob(S["A-wrap"].tx).includes(BigInt(S["A-wrap"].amount).toString(16).padStart(32, "0")), "script: control: the amount IS public when U is first wrapped", "300 U");
    await side("script, out", {
      joins: [S["A-exit-join"].tx, S["B-exit-join"].tx], dispatch: S["exit-dispatch"].tx, settle: S["exit-settle"].tx,
      claims: [S["A-exit-claim"].tx, S["B-exit-claim"].tx], total: S["exit-settle"].total,
    }, true);
    const got = [S["A-exit-claim"].received, S["B-exit-claim"].received];
    check(BigInt(got[0]) > BigInt(V.run.deposits.A) && BigInt(got[1]) > BigInt(V.run.deposits.B), "recorded: both wallets got back more than they put in", got.map(amount).join(" and "));
    check(/NotEntitled/.test(S["not-readable"].refused), "recorded: one depositor asked for the other's balance and Zama refused");
    if (VA) {
      await side("app, in", VA.in, false);
      await deposits("app, in", VA.in);
      await side("app, out", VA.out, true);
      check(VA.in.joins.every((h, i) => lc(txs.get(h).from) === lc(VA.wallets[i])), "app: each deposit came from its own browser wallet", VA.viewports.join(" and "));
    }
    const rate = BigInt(await call(V.market.vToken, "0xae9d70b0"));
    check(rate > 0n, "Venus pays interest on this market now", `${((Number(rate) / 1e18) * (31_536_000 / 0.45) * 100).toFixed(2)}% a year at 0.45 s blocks`);
  }
}

// ------------------------------------------- expiring, revocable auditor access
// A holder grants read access to their gate position through Zama's ACL, then
// revokes it. This is the script run; the runs in the app are checked below.

{
  const DF = join(ROOT, "contracts/deployments/delegation-testnet.json");
  let DL = null;
  try {
    DL = JSON.parse(readFileSync(DF, "utf8"));
  } catch {
    /* no delegation record yet */
  }
  if (DL) {
    section("Auditor access that expires and can be revoked (Zama ACL, gate unchanged)");
    const GRANT = "0x04f61a95"; // delegateForUserDecryption(address,address,uint64)
    const REVOKE = "0x669e6316"; // revokeDelegationForUserDecryption(address,address)
    const pairs = [
      { tag: "script", grant: DL.steps.find((x) => x.step === "grant").tx, revoke: DL.steps.find((x) => x.step === "revoke").tx },
    ];
    for (const pr of pairs) {
      for (const [kind, sel] of [["grant", GRANT], ["revoke", REVOKE]]) {
        const r = await load(pr[kind]);
        const t = txs.get(pr[kind]);
        const forGate = t.input.toLowerCase().includes(G.gate.slice(2).toLowerCase());
        const toDelegate = t.input.toLowerCase().includes(DL.auditor.slice(2).toLowerCase());
        check(
          r?.status === "0x1" && lc(t.from) === lc(DL.holder) && lc(t.to) === lc(DL.acl) && t.input.slice(0, 10) === sel && forGate && toDelegate &&
            r.logs.some((l) => lc(l.address) === lc(DL.acl)),
          `${pr.tag}: ${kind} sent by the holder to Zama's ACL, for this gate and this auditor, event emitted`,
          pr[kind].slice(0, 12),
        );
      }
    }
    const refusedBefore = DL.steps.find((x) => x.step === "before-grant");
    const read = DL.steps.find((x) => x.step === "auditor-reads");
    const refusedAfter = DL.steps.find((x) => x.step === "after-revoke");
    check(!refusedBefore.ok && read.ok && !refusedAfter.ok, `recorded: refused before grant, read ${Number(read.value) / 1e6} while active, refused after revoke`);
  }
}

// ----------------------------------------------------- the app, browser wallet
// Every transaction the app sent for two fresh wallets, desktop and phone.

{
  const AF = join(ROOT, "contracts/deployments/app-run.json");
  let AP = null;
  try {
    AP = JSON.parse(readFileSync(AF, "utf8"));
  } catch {
    /* no app run recorded yet */
  }
  if (AP) {
    section("In the app, with a browser wallet (current gate)");
    check(lc(AP.gate) === GATE, "the record is for this gate");
    const ACL = "0x9adac873ae2f737af011f0778305cff0b220ac36";
    for (const run of AP.runs) {
      const who = lc(run.wallet);
      const all = [...Object.values(run.txs), run.share.grant, run.share.revoke];
      await Promise.all(all.map(load));
      check(all.every((h) => receipts.get(h)?.status === "0x1" && lc(txs.get(h).from) === who), `${run.viewport}: all ${all.length} transactions succeeded, from this wallet`, run.wallet);
      const d = run.txs.deposit;
      const ev = gateLogs(receipts.get(d), TOPIC.GateDeposited).some((l) => wordInt(pad(l.topics[1])) === vid("Hestia") && lc(wordAddr(pad(l.topics[2]))) === who);
      check(ev && txs.get(d).input.startsWith(SEL.gateDeposit), `${run.viewport}: deposit into Hestia, Deposited emitted`, d);
      const { text } = blobWithoutPublicMinimum(d, vaultByName("Hestia").terms.minTicket);
      check(!text.includes(u64(run.deposit)), `${run.viewport}: ${cusdc(run.deposit)} is not in its calldata or logs`);
      check(blob(run.txs.shield).includes(u64(run.deposit)), `${run.viewport}: control: the same ${cusdc(run.deposit)} IS found in the public shield before it`);
      for (const [kind, sel] of [["grant", "0x04f61a95"], ["revoke", "0x669e6316"]]) {
        const t = txs.get(run.share[kind]);
        const input = lc(t.input);
        check(lc(t.to) === ACL && input.startsWith(sel) && input.includes(GATE.slice(2)) && input.includes(lc(run.share.auditor).slice(2)), `${run.viewport}: ${kind} sent to Zama's ACL, for this gate and this auditor`, run.share[kind].slice(0, 12));
      }
      check(timeOf(run.share.grant) < timeOf(run.share.revoke), `${run.viewport}: the revoke came after the grant`);
    }
  }
}

// -------------------------------------------------------------------- gas table

const ROWS = [
  ["Deploy the gate", G.deployTx],
  ["Create a vault (Ploutos)", vaultByName("Ploutos").createTx],
  ["Fund a reserve (Ploutos)", vaultByName("Ploutos").reserveTx],
  ["Deposit, encrypted (Hestia, 500)", step("deposit-hestia").tx],
  ["Deposit with entry fee (Ploutos, 1,000)", step("deposit-ploutos").tx],
  ["Deposit under the minimum: sent back", step("deposit-under-minimum").tx],
  ["Refused: not on the approved list", step("refusal-not-eligible").tx],
  ["Refused: exit before the lock", step("refusal-locked-exit").tx],
  ["Exit after the lock (Dokime)", step("exit-dokime").tx],
];
const table = [
  "| Action | Result | Gas used | Transaction |",
  "|---|---|---:|---|",
  ...ROWS.map(([label, hash]) => {
    const r = receipts.get(hash);
    const gas = Number(BigInt(r.gasUsed)).toLocaleString("en-US");
    return `| ${label} | ${r.status === "0x1" ? "succeeded" : "reverted"} | ${gas} | [${hash.slice(0, 10)}…](${G.explorer}/tx/${hash}) |`;
  }),
  "",
  `On-chain checks by \`node evidence/verify-gate.mjs\`: **${passed} passed, ${failed} failed** (${new Date().toISOString().slice(0, 10)}).`,
].join("\n");

console.log(`\n${passed} checks passed, ${failed} failed`);

if (process.argv.includes("--readme") && failed === 0) {
  const file = join(ROOT, "README.md");
  const start = "<!-- gate-measured:start (written by evidence/verify-gate.mjs --readme; do not edit by hand) -->";
  const end = "<!-- gate-measured:end -->";
  const md = readFileSync(file, "utf8");
  const a = md.indexOf(start);
  const b = md.indexOf(end);
  if (a < 0 || b < a) {
    console.error("README.md has no gate-measured block");
    process.exit(1);
  }
  writeFileSync(file, md.slice(0, a + start.length) + "\n" + table + "\n" + md.slice(b));
  console.log("README.md gate-measured block rewritten");
}
process.exit(failed ? 1 : 0);
