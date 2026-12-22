#!/usr/bin/env node
// Writes docs/PROOF.md from the deployment records: every transaction hash,
// what it shows, and how to replay or re-check it. No keys, no network.
//
//   node evidence/proof.mjs          rewrite docs/PROOF.md
//   node evidence/proof.mjs --check  exit 1 if docs/PROOF.md is out of date
//
// Sources: contracts/deployments/yield-gate.json, delegation-testnet.json,
// venus-testnet.json, and wallet-run.json when a real-wallet run is recorded.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const rec = (f) => JSON.parse(readFileSync(join(ROOT, "contracts/deployments", f), "utf8"));
const G = rec("yield-gate.json");
const D = rec("delegation-testnet.json");
const V = rec("venus-testnet.json");
const W = existsSync(join(ROOT, "contracts/deployments/wallet-run.json")) ? rec("wallet-run.json") : null;
const A = existsSync(join(ROOT, "contracts/deployments/app-run.json")) ? rec("app-run.json") : null;

const X = G.explorer || "https://testnet.bscscan.com";
const short = (h) => `${h.slice(0, 6)}…${h.slice(-4)}`;
const tx = (h) => `[\`${short(h)}\`](${X}/tx/${h})`;
const addr = (a) => `[\`${short(a)}\`](${X}/address/${a})`;
const row = (cells) => `| ${cells.join(" | ")} |`;

const L = [];
L.push("# Proof on chain");
L.push("");
L.push("<!-- Written by evidence/proof.mjs from contracts/deployments/*.json. Do not edit by hand. -->");
L.push("");
L.push(
  "Every transaction below is on BNB Chain testnet (chain 97). Open any of them on BscScan and look for the amount. " +
    "Strategies are mocks, the APY is simulated, and nothing here is audited.",
);
L.push("");
L.push("## Re-check it yourself");
L.push("");
L.push("No keys, no gas, no installs. Node 22 or newer.");
L.push("");
L.push("```sh");
L.push("git clone https://github.com/kaizen-builds/lattice && cd lattice");
L.push("node evidence/verify-gate.mjs   # re-reads the vault contract, its terms and every transaction below");
L.push("node evidence/proof.mjs --check # this page matches the records");
L.push("```");
L.push("");
L.push(
  "Behind a proxy, add `NODE_USE_ENV_PROXY=1`. To use your own node, set `RPC_BSC_TESTNET`. " +
    "The scripts that made these runs are in [app/scripts](../app/scripts); they need a funded key.",
);
L.push("");
L.push("## The contrast");
L.push("");
L.push(row(["Deposit", "What anyone sees on BscScan", "Transaction"]));
L.push(row(["---", "---", "---"]));
const venusSupply = V.steps.find((s) => /supply/i.test(s.step));
const hestia = G.liveRun.steps.find((s) => s.step === "deposit-hestia");
if (venusSupply) L.push(row(["Venus vUSDT supply, plain USDT", "100 USDT, in the transfer and the Mint event", tx(venusSupply.tx)]));
if (hestia) L.push(row(["Lattice deposit into Hestia", "The wallet, the vault and the time. The amount is a Zama FHE ciphertext", tx(hestia.tx)]));
L.push("");
L.push("## Contracts");
L.push("");
L.push(row(["Contract", "Address", "Deployed"]));
L.push(row(["---", "---", "---"]));
L.push(row(["Vault contract", addr(G.gate), `${tx(G.deployTx)}, block ${G.deployBlock}`]));
L.push(row(["cUSDC (Zama ERC-7984 wrapper)", addr(G.token), ""]));
L.push(row(["USDCMock", addr(G.usdcMock), ""]));
L.push(row(["Curator", addr(G.curator), ""]));
L.push(row(["Demo auditor", addr(G.auditor), ""]));
if (G.sourceVerification?.url)
  L.push("");
if (G.sourceVerification?.url)
  L.push(`Source: Sourcify **${G.sourceVerification.sourcify.replace("_", " ")}**, ${G.sourceVerification.url}`);
L.push("");
L.push("## Vaults");
L.push("");
L.push(row(["Vault", "Simulated APY", "Lock", "Entry", "Created", "Reserve funded"]));
L.push(row(["---", "---:", "---", "---", "---", "---"]));
for (const v of G.vaults) {
  const t = v.terms;
  const n = t.lockSeconds >= 86400 ? t.lockSeconds / 86400 : t.lockSeconds / 60;
  const lock = `${n} ${t.lockSeconds >= 86400 ? "day" : "minute"}${n === 1 ? "" : "s"}`;
  L.push(row([v.name, `${(t.apyBps / 100).toFixed(2)}%`, lock, t.gated ? "Approved only" : "Open to all", tx(v.createTx), tx(v.reserveTx)]));
}
L.push("");
L.push(`## Fresh-wallet run, ${G.liveRun.date}`);
L.push("");
L.push(`${G.liveRun.how}.`);
L.push("");
L.push(row(["Step", "What it shows", "Transaction"]));
L.push(row(["---", "---", "---"]));
for (const s of G.liveRun.steps) L.push(row([`\`${s.step}\``, s.detail, s.tx ? tx(s.tx) : "read off chain, no transaction"]));
L.push("");
L.push(`## Read access you give and take back, ${D.date}`);
L.push("");
L.push(`Through Zama's ACL at ${addr(D.acl)}. The holder ${addr(D.holder)} grants ${addr(D.auditor)} read access, then revokes it.`);
L.push("");
L.push(row(["Step", "Result", "Transaction"]));
L.push(row(["---", "---", "---"]));
for (const s of D.steps) {
  const res = s.value ? `auditor decrypts ${Number(s.value) / 1e6} cUSDC` : s.ok === false ? "read refused, no active access" : s.expires ? `expires ${s.expires}` : s.step === "revoke" ? "access removed" : "";
  L.push(row([`\`${s.step}\``, res, s.tx ? tx(s.tx) : "off chain read"]));
}
if (D.earlierGateInApp) {
  L.push("");
  L.push("The same flow also ran in the app, on the earlier gate before the redeploy:");
  L.push("");
  L.push(row(["Run", "Result", "Transactions"]));
  L.push(row(["---", "---", "---"]));
  for (const r of D.earlierGateInApp.runs) L.push(row([`in the app, ${r.viewport}`, r.auditorRead, `${tx(r.grant)} grant, ${tx(r.revoke)} revoke`]));
}
L.push("");
if (A) {
  L.push(`## In the app, with a browser wallet, ${A.date}`);
  L.push("");
  L.push(`${A.how} Current gate, two fresh wallets.`);
  L.push("");
  L.push(row(["Step", ...A.runs.map((r) => `${r.viewport}, ${addr(r.wallet)}`)]));
  L.push(row(["---", ...A.runs.map(() => "---")]));
  for (const [k, label] of [["mint", "Get test USDC"], ["approve", "Approve the wrapper"], ["shield", "Shield into cUSDC (public)"], ["allow", "Allow the vault contract for 10 minutes"], ["deposit", "Encrypted deposit into Hestia"], ["exit", "Exit after the lock"]])
    if (A.runs.some((r) => r.txs[k])) L.push(row([label, ...A.runs.map((r) => (r.txs[k] ? tx(r.txs[k]) : "not yet"))]));
  L.push(row(["Position, decrypted", ...A.runs.map((r) => r.decrypted)]));
  L.push(row(["Share read access, then revoke", ...A.runs.map((r) => `${tx(r.share.grant)} grant, ${tx(r.share.revoke)} revoke`)]));
  L.push(row(["What the auditor read", ...A.runs.map((r) => r.share.read)]));
  L.push("");
}
L.push("## Real wallet in the app");
L.push("");
if (W) {
  L.push(`${W.wallet} on ${W.date}, ${W.device}. App build ${W.build}.`);
  L.push("");
  L.push(row(["Step", "Transaction"]));
  L.push(row(["---", "---"]));
  for (const s of W.steps) L.push(row([s.step, s.tx ? tx(s.tx) : s.result ?? ""]));
} else {
  L.push(
    "Not recorded yet. The 21 Dec in-app run used an injected test wallet, not MetaMask itself. " +
      "Steps to record a real-wallet run: [WALLET_RUN.md](submission/WALLET_RUN.md).",
  );
}
L.push("");

const out = L.join("\n");
const path = join(ROOT, "docs/PROOF.md");
if (process.argv.includes("--check")) {
  const cur = existsSync(path) ? readFileSync(path, "utf8") : "";
  if (cur !== out) {
    console.error("docs/PROOF.md is out of date. Run: node evidence/proof.mjs");
    process.exit(1);
  }
  console.log("docs/PROOF.md matches the records");
} else {
  writeFileSync(path, out);
  console.log("wrote docs/PROOF.md");
}
