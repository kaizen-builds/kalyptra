#!/usr/bin/env node
// Re-checks every Kalyptra claim that lives on chain, from a public BSC
// testnet RPC. No keys, no wallet, no installs: Node 22+ only.
//
//   node evidence/verify.mjs            print each check, exit 1 on any FAIL
//   node evidence/verify.mjs --readme   also rewrite the "Measured" block in docs/PAYMENTS.md
//
// RPC: set RPC_BSC_TESTNET to use your own node. Behind an HTTPS proxy, run
// with NODE_USE_ENV_PROXY=1.
//
// Source of every address and hash: contracts/deployments/bsc-testnet.json.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const D = JSON.parse(readFileSync(join(ROOT, "contracts/deployments/bsc-testnet.json"), "utf8"));
const RPCS = process.env.RPC_BSC_TESTNET
  ? [process.env.RPC_BSC_TESTNET]
  : ["https://bsc-testnet.bnbchain.org", "https://data-seed-prebsc-1-s1.bnbchain.org:8545"];

// keccak256 of each signature (checked against viem in app/test/evidence.test.ts).
const TOPIC = {
  Transfer: "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
  Approval: "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
  ConfidentialTransfer: "0x67500e8d0ed826d2194f514dd0d8124f35648ab6e3fb5e6ed867134cffe661e9",
  OperatorSet: "0x921a218a75d18e8ec5704851e6b234a85725b21a2521ce889622c35dedc1fa12",
  Deposited: "0x20a3fe276908af20d1fa2f8f48225ac6a1997eb2d38695c580adeb4124a1a59b",
  PayrollRun: "0x41f71c574e8d944650516ea83473ff6dfaf3aa3ae8459e025e34588001bab54a",
  ClaimCreated: "0x4e2ad3109e66bcaeb172e01366642abf61e1f72db8f6ef0298f8aebb7117be64",
  ClaimRedeemed: "0xa381198ae5c8ad140a49fa261fb606dfe449916e09264b85e7d8e3e22c7d364d",
  ProofCreated: "0x731d33f641a0c47fb658aa44b6c533374d0409b3742774cc6b75c881461e6c0f",
  ProofRevealed: "0x5dd441ed3eb7f81eb4223dbd85d9eb6fccb4bea0bfbff9e0288d361acbaae058",
};
const SEL = {
  decimals: "0x313ce567",
  underlying: "0x6f307dc3",
  token: "0xfc0c546a",
  getProof: "0x11149ada",
  getClaim: "0xc9100bcb",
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
        if (body.error) throw new Error(`${method}: ${body.error.message}`);
        return body.result;
      } catch (e) {
        last = e;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }
  throw last;
}

const lc = (s) => (s ?? "").toLowerCase();
const word = (hex, i) => hex.slice(2 + i * 64, 2 + (i + 1) * 64);
const wordAddr = (w) => "0x" + w.slice(24);
const wordInt = (w) => BigInt("0x" + w);
const topicAddr = (t) => "0x" + t.slice(26);
const pad = (hex) => hex.replace(/^0x/, "").toLowerCase().padStart(64, "0");
const call = (to, data) => rpc("eth_call", [{ to, data }, "latest"]);
const usdc = (v) => `${(Number(v) / 1e6).toLocaleString("en-US")} USDC`;

let passed = 0;
let failed = 0;
function check(ok, label, detail = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "ok  " : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
}
function section(name) {
  console.log(`\n${name}`);
}

const C = D.contracts;
const DEPLOYER = lc(D.kalyptraVaultDeployment.deployer);
const VAULT = lc(C.kalyptraVault);
const CUSDC = lc(C.cUSDCMock);
const USDC = lc(C.USDCMock);
const step = (name) => D.liveRun.steps.find((s) => s.step === name);

const receipts = new Map();
const txs = new Map();
const blocks = new Map();
async function load(hash) {
  if (!receipts.has(hash)) {
    const [r, t] = await Promise.all([
      rpc("eth_getTransactionReceipt", [hash]),
      rpc("eth_getTransactionByHash", [hash]),
    ]);
    receipts.set(hash, r);
    txs.set(hash, t);
    if (r && !blocks.has(r.blockNumber)) {
      blocks.set(r.blockNumber, await rpc("eth_getBlockByNumber", [r.blockNumber, false]));
    }
  }
  return { r: receipts.get(hash), t: txs.get(hash) };
}
const logsOf = (r, address, topic0) =>
  r.logs.filter((l) => lc(l.address) === address && l.topics[0] === topic0);

// --------------------------------------------------------------- the checks

section("Deployments: every address has code on chain 97");
const named = {
  ...C,
  "Zama ACL": D.zamaProtocol.acl,
  "Zama FHEVMExecutor": D.zamaProtocol.fhevmExecutor,
  "Zama InputVerifier": D.zamaProtocol.inputVerifier,
  "Zama KMSVerifier": D.zamaProtocol.kmsVerifier,
  "Zama ProtocolConfig": D.zamaProtocol.protocolConfig,
};
for (const [name, addr] of Object.entries(named)) {
  const code = await rpc("eth_getCode", [addr, "latest"]);
  check(code && code.length > 2, `${name} ${addr}`, `${(code.length - 2) / 2} bytes`);
}
check(wordInt(word(await call(USDC, SEL.decimals), 0)) === 6n, "USDCMock has 6 decimals");
check(wordInt(word(await call(CUSDC, SEL.decimals), 0)) === 6n, "cUSDCMock has 6 decimals");
check(lc(wordAddr(word(await call(CUSDC, SEL.underlying), 0))) === USDC, "cUSDCMock wraps USDCMock (underlying())");
check(lc(wordAddr(word(await call(VAULT, SEL.token), 0))) === CUSDC, "KalyptraVault.token() is cUSDCMock");

{
  const { r, t } = await load(D.kalyptraVaultDeployment.deployTx);
  check(r.status === "0x1" && lc(r.contractAddress) === VAULT, "KalyptraVault was created by the recorded deploy tx");
  check(lc(t.from) === DEPLOYER, "deployed by the recorded deployer", DEPLOYER);
  check(Number(r.blockNumber) === D.kalyptraVaultDeployment.block, "in the recorded block", String(D.kalyptraVaultDeployment.block));
}

section(`Live run, ${D.liveRun.date}: every transaction succeeded, sent where recorded`);
const EXPECT_TO = {
  mint: USDC,
  approve: USDC,
  shield: CUSDC,
  "private-send": CUSDC,
  "operator-grant": CUSDC,
  "vault-deposit": VAULT,
  payroll: VAULT,
  "claim-create": VAULT,
  "claim-redeem": VAULT,
  "proof-create": VAULT,
  "proof-reveal": VAULT,
  unshield: CUSDC,
};
for (const s of D.liveRun.steps.filter((s) => s.tx)) {
  const { r, t } = await load(s.tx);
  const from = s.step === "claim-redeem" ? lc(s.claimant) : DEPLOYER;
  check(
    r && r.status === "0x1" && lc(t.to) === EXPECT_TO[s.step] && lc(t.from) === from,
    `${s.step} succeeded`,
    `${s.tx.slice(0, 12)}…, block ${Number(r?.blockNumber)}`,
  );
}

section("What each transaction did, read from its own logs");
{
  const { r } = await load(step("mint").tx);
  const [l] = logsOf(r, USDC, TOPIC.Transfer);
  check(!!l && BigInt(l.data) === 1_000_000_000n && lc(topicAddr(l.topics[2])) === DEPLOYER, "mint: 1,000 USDC to the wallet, amount public in the log");
}
{
  const { r } = await load(step("shield").tx);
  const [pub] = logsOf(r, USDC, TOPIC.Transfer);
  const [conf] = logsOf(r, CUSDC, TOPIC.ConfidentialTransfer);
  check(!!pub && BigInt(pub.data) === 1_000_000_000n && lc(topicAddr(pub.topics[2])) === CUSDC, "shield: 1,000 USDC into the wrapper (entry amount is public)");
  check(!!conf && lc(topicAddr(conf.topics[2])) === DEPLOYER, "shield: cUSDC minted to the wallet as an encrypted amount");
}
{
  const s = step("private-send");
  const { r } = await load(s.tx);
  const [l] = logsOf(r, CUSDC, TOPIC.ConfidentialTransfer);
  check(!!l && lc(topicAddr(l.topics[1])) === DEPLOYER && lc(topicAddr(l.topics[2])) === lc(s.to), "private send: sender and recipient public, amount an encrypted handle", `handle ${l?.topics[3].slice(0, 14)}…`);
}
{
  const s = step("operator-grant");
  const { r } = await load(s.tx);
  const [l] = logsOf(r, CUSDC, TOPIC.OperatorSet);
  const until = l ? wordInt(word(l.data, 0)) : 0n;
  const granted = Number(BigInt(blocks.get(r.blockNumber).timestamp));
  check(!!l && lc(topicAddr(l.topics[2])) === VAULT && until === BigInt(s.until), "operator: the vault may move cUSDC until the recorded time", `${Number(until) - granted} s after the grant`);
  const latest = await rpc("eth_getBlockByNumber", ["latest", false]);
  check(BigInt(latest.timestamp) > until, "operator: that permission has since expired on its own");
}
{
  const { r } = await load(step("vault-deposit").tx);
  check(logsOf(r, VAULT, TOPIC.Deposited).some((l) => lc(topicAddr(l.topics[1])) === DEPLOYER), "vault deposit: Deposited(wallet), no amount in the event");
  check(logsOf(r, CUSDC, TOPIC.ConfidentialTransfer).some((l) => lc(topicAddr(l.topics[2])) === VAULT), "vault deposit: encrypted transfer wallet → vault");
}
{
  const s = step("payroll");
  const { r } = await load(s.tx);
  const [run] = logsOf(r, VAULT, TOPIC.PayrollRun);
  check(!!run && lc(topicAddr(run.topics[1])) === DEPLOYER && run.topics[2] === s.runId && BigInt(run.data) === BigInt(s.recipients.length), `payroll: run ${s.runId.slice(0, 10)}… paid ${s.recipients.length} people`);
  const paid = logsOf(r, CUSDC, TOPIC.ConfidentialTransfer).map((l) => lc(topicAddr(l.topics[2])));
  check(s.recipients.every((a) => paid.includes(lc(a))), "payroll: one encrypted transfer from the vault to each person");
}
{
  const s = step("claim-create");
  const { r } = await load(s.tx);
  const [l] = logsOf(r, VAULT, TOPIC.ClaimCreated);
  check(!!l && l.topics[1] === s.claimId && lc(wordAddr(word(l.data, 0))) === lc(s.boundTo), "claim link: created, locked to the recorded wallet, no amount in the event");
  const claim = await call(VAULT, SEL.getClaim + pad(s.claimId));
  check(wordInt(word(claim, 5)) === 1n && wordInt(word(claim, 6)) === 0n, "claim link: on chain today it is claimed, not refunded");
}
{
  const s = step("claim-redeem");
  const { r } = await load(s.tx);
  check(logsOf(r, VAULT, TOPIC.ClaimRedeemed).some((l) => l.topics[1] === step("claim-create").claimId && lc(topicAddr(l.topics[2])) === lc(s.claimant)), "claim redeemed by the wallet it was locked to");
}
{
  const s = step("proof-create");
  const { r } = await load(s.tx);
  const [l] = logsOf(r, VAULT, TOPIC.ProofCreated);
  check(!!l && BigInt(l.topics[1]) === BigInt(s.proofId) && wordInt(word(l.data, 0)) === 300_000_000n, "proof: created for 'at least 300 USDC' (the threshold is public by design)");
  const { r: rr } = await load(step("proof-reveal").tx);
  const [rev] = logsOf(rr, VAULT, TOPIC.ProofRevealed);
  check(!!rev && BigInt(rev.data) === 1n, "proof: answer revealed on chain: YES");
  const p = await call(VAULT, SEL.getProof + pad(BigInt(s.proofId).toString(16)));
  check(lc(wordAddr(word(p, 0))) === DEPLOYER && wordInt(word(p, 1)) === 300_000_000n && wordInt(word(p, 5)) === 1n && wordInt(word(p, 6)) === 1n, "proof: getProof(0) today: revealed, YES, threshold 300");
}
{
  const { r } = await load(step("unshield").tx);
  const [l] = logsOf(r, USDC, TOPIC.Transfer);
  check(!!l && BigInt(l.data) === 10_000_000n && lc(topicAddr(l.topics[2])) === DEPLOYER, "cash out: 10 USDC back to the wallet (exit amount is public)");
}

section("Privacy: the hidden amounts appear nowhere in the transaction");
// Each amount is searched as its 8-byte (uint64) value anywhere in the
// calldata, every log topic and every log's data. The control rows show the
// same search finds public amounts where the design makes them public.
const blob = (hash) => {
  const r = receipts.get(hash);
  const t = txs.get(hash);
  return lc(t.input + r.logs.map((l) => l.topics.join("") + l.data).join(""));
};
const u64 = (v) => BigInt(v).toString(16).padStart(16, "0");
const hidden = [
  ["private send", "private-send", 25_000_000n],
  ["vault deposit", "vault-deposit", 600_000_000n],
  ["payroll, first salary", "payroll", 100_000_000n],
  ["payroll, second salary", "payroll", 150_000_000n],
  ["claim link, created", "claim-create", 50_000_000n],
  ["claim link, redeemed", "claim-redeem", 50_000_000n],
];
for (const [label, name, v] of hidden) {
  check(!blob(step(name).tx).includes(u64(v)), `${label}: ${usdc(v)} not on chain`);
}
const controls = [
  ["control: mint", "mint", 1_000_000_000n],
  ["control: shield", "shield", 1_000_000_000n],
  ["control: proof threshold", "proof-create", 300_000_000n],
  ["control: cash out", "unshield", 10_000_000n],
];
for (const [label, name, v] of controls) {
  check(blob(step(name).tx).includes(u64(v)), `${label}: ${usdc(v)} is visible, as designed`);
}

// ------------------------------------------------------------------ measured

const GAS_ROWS = [
  ["Get test USDC (mint)", "mint"],
  ["Add: wrap into cUSDC", "shield"],
  ["Private send", "private-send"],
  ["Allow the vault for 10 minutes", "operator-grant"],
  ["Move into the vault", "vault-deposit"],
  ["Payroll, 2 people", "payroll"],
  ["Create a claim link", "claim-create"],
  ["Claim a link", "claim-redeem"],
  ["Create a proof", "proof-create"],
  ["Reveal the proof's answer", "proof-reveal"],
  ["Cash out (final step)", "unshield"],
];
const t0 = Number(BigInt(blocks.get(receipts.get(step("mint").tx).blockNumber).timestamp));
const t1 = Number(BigInt(blocks.get(receipts.get(step("unshield").tx).blockNumber).timestamp));
const table = [
  "| Action | Gas used | Transaction |",
  "|---|---:|---|",
  ...GAS_ROWS.map(([label, name]) => {
    const s = step(name);
    const gas = Number(BigInt(receipts.get(s.tx).gasUsed)).toLocaleString("en-US");
    return `| ${label} | ${gas} | [${s.tx.slice(0, 10)}…](${D.explorer}/tx/${s.tx}) |`;
  }),
].join("\n");

console.log(`\n${passed} checks passed, ${failed} failed`);
console.log(`Full loop, mint to cash out: ${Math.floor((t1 - t0) / 60)} min ${(t1 - t0) % 60} s of chain time.`);

if (process.argv.includes("--readme")) {
  const path = join(ROOT, "docs/PAYMENTS.md");
  const readme = readFileSync(path, "utf8");
  const start = "<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->";
  const end = "<!-- measured:end -->";
  const i = readme.indexOf(start);
  const j = readme.indexOf(end);
  if (i < 0 || j < 0) throw new Error("docs/PAYMENTS.md has no measured block");
  const today = new Date().toISOString().slice(0, 10);
  const body = `${table}\n\nOn-chain checks by \`node evidence/verify.mjs\`: **${passed} passed, ${failed} failed** (${today}).`;
  writeFileSync(path, readme.slice(0, i + start.length) + "\n" + body + "\n" + readme.slice(j));
  console.log("docs/PAYMENTS.md measured block updated.");
}

process.exit(failed ? 1 : 0);
