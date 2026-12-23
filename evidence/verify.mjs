#!/usr/bin/env node
// Re-checks every on-chain claim about Lattice from a public BSC testnet RPC.
// No keys, no wallet, no installs: Node 22+.
//
//   node evidence/verify.mjs            print each check, exit 1 on any FAIL
//   node evidence/verify.mjs sharing    one claim: contracts, contrast, loop, app or sharing
//   node evidence/verify.mjs --readme   also rewrite the "measured" block in README.md
//
// RPC: set RPC_BSC_TESTNET to use your own node. Behind an HTTPS proxy, run
// with NODE_USE_ENV_PROXY=1. Addresses and hashes come from
// contracts/deployments/*.json. What this can't check: docs/verify.md.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const record = (f) => JSON.parse(readFileSync(join(ROOT, "contracts/deployments", f), "utf8"));
const V = record("venus-vault.json"), APP = record("venus-app-run.json"), SH = record("venus-share.json"), PLAIN = record("venus-plain.json"), OFF = record("venus-unwrap.json");
const RPCS = process.env.RPC_BSC_TESTNET
  ? [process.env.RPC_BSC_TESTNET]
  : ["https://bsc-testnet.bnbchain.org", "https://data-seed-prebsc-1-s1.bnbchain.org:8545"];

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
          signal: AbortSignal.timeout(20_000),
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
const call = (to, data) => rpc("eth_call", [{ to, data }, "latest"]);
const callAddr = async (to, data) => "0x" + (await call(to, data)).slice(26, 66).toLowerCase();
// Amounts as they would look in public data: 8 bytes for the 6-decimal private
// tokens, 16 bytes for U's 18 decimals.
const hex6 = (v) => BigInt(v).toString(16).padStart(16, "0");
const hex18 = (v) => (BigInt(v) * 10n ** 12n).toString(16).padStart(32, "0");
const U = (v) => `${Number(v) / 1e6} U`;

let passed = 0, failed = 0;
function check(ok, label, detail = "") {
  if (ok) passed++; else failed++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${label}${detail ? `: ${detail}` : ""}`);
}
const section = (name) => console.log(`\n${name}`);

const seen = new Map();
async function load(hash) {
  if (!seen.has(hash)) {
    const [r, t] = await Promise.all([rpc("eth_getTransactionReceipt", [hash]), rpc("eth_getTransactionByHash", [hash])]);
    seen.set(hash, { r, t });
  }
  return seen.get(hash);
}
const R = (h) => seen.get(h).r, T = (h) => seen.get(h).t;
/** Everything public in a transaction: what was sent, and every log. */
const blob = (h) => lc([T(h).input, ...R(h).logs.flatMap((l) => [l.data, ...l.topics])].join(" "));

const JOIN = "0xde642119"; // confidentialTransferAndCall(address,bytes32,bytes,bytes)
const MINT = "0xb4c03061fb5b7fed76389d5af8f2e0ddb09f8c70d1333abbb62582835e10accb"; // Venus: Mint(address,uint256,uint256,uint256)
const REDEEM = "0xbd5034ffbd47e4e72a94baa2cdb74c6fad73cb3bcdc13036b72ec8306f5a7646"; // Venus: Redeem(address,uint256,uint256,uint256)
const GRANT = "0x04f61a95"; // Zama ACL: delegateForUserDecryption(address,address,uint64)
const REVOKE = "0x669e6316"; // Zama ACL: revokeDelegationForUserDecryption(address,address)
const UNWRAP = "0x5bf4ef06"; // cU: unwrap(address,address,bytes32,bytes)
const FINISH = "0x5bb67a05"; // cU: finalizeUnwrap(bytes32,uint64,bytes)
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"; // ERC-20 Transfer
const ACL = "0x9adac873ae2f737af011f0778305cff0b220ac36";

const C = V.contracts, S = V.run.steps, vU = lc(V.market.vToken);
const at = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, lc(v.address)]));

/** One trip in or out: { wallets joined, sent on, settled, claimed }. */
async function side(tag, x, out) {
  const [batcher, token] = out ? [at.redeemBatcher, at.cvU] : [at.depositBatcher, at.cU];
  const every = [...x.joins, x.dispatch, x.settle, ...x.claims];
  await Promise.all(every.map(load));
  check(every.every((h) => R(h)?.status === "0x1"), `${tag}: all ${every.length} transactions succeeded`);
  check(x.joins.every((h) => lc(T(h).to) === token && T(h).input.startsWith(JOIN) && lc(T(h).input).includes(batcher.slice(2))), `${tag}: every wallet joined with an encrypted amount`);
  check(R(x.settle).logs.some((l) => lc(l.address) === vU && lc(l.topics[0]) === (out ? REDEEM : MINT)), `${tag}: settling it emitted Venus's own ${out ? "Redeem" : "Mint"} event`, x.settle);
  if (x.total) check(blob(x.settle).includes(hex6(x.total)), `${tag}: control: the total IS public`, `${Number(x.total) / 1e6}`);
  (x.deposits ?? []).forEach((d, i) => {
    const hit = [x.joins[i], x.settle, x.claims[i]].filter(Boolean).some((h) => blob(h).includes(hex6(d)) || blob(h).includes(hex18(d)));
    check(!hit, `${tag}: ${U(d)} is not in that wallet's deposit, the settlement or the claim`);
  });
}

const CLAIMS = ["contracts", "contrast", "loop", "app", "sharing"];
const asked = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (asked.some((a) => !CLAIMS.includes(a))) { console.error(`Pick from: ${CLAIMS.join(", ")}. With none, all of them run.`); process.exit(2); }
const want = (claim) => !asked.length || asked.includes(claim);

if (want("contracts")) {
  section("The contracts");
  check((await rpc("eth_chainId", [])) === "0x61", "this is BNB Chain testnet, chain 97");
  for (const [k, c] of Object.entries(C)) {
    const [code] = await Promise.all([rpc("eth_getCode", [c.address, "latest"]), load(c.tx)]);
    check(code.length > 2 && R(c.tx).status === "0x1" && lc(R(c.tx).contractAddress) === lc(c.address), `${k} was deployed by the recorded transaction`, c.address);
  }
  const underlying = (a) => callAddr(a, "0x6f307dc3");
  const symbol = async (a) => Buffer.from((await call(a, "0x95d89b41")).slice(130).replace(/(00)+$/, ""), "hex").toString();
  const nameOf = async (a) => Buffer.from((await call(a, "0x06fdde03")).slice(130).replace(/(00)+$/, ""), "hex").toString();
  check((await symbol(V.market.asset)) === "U" && (await nameOf(V.market.asset)) === "United Stables" && (await symbol(vU)) === "vU", "the token is U, United Stables, and its Venus market is vU", V.market.asset);
  check((await underlying(at.cU)) === lc(V.market.asset), "cU wraps U");
  check((await underlying(at.cvU)) === vU && (await underlying(vU)) === lc(V.market.asset), "cvU wraps Venus's own vU, and vU's underlying is U");
  const rate = BigInt(await call(vU, "0xae9d70b0")); // supplyRatePerBlock()
  check(rate > 0n, "Venus pays interest on this market now", `${((Number(rate) / 1e18) * (31_536_000 / 0.45) * 100).toFixed(2)}% a year at 0.45 s blocks`);
}

if (want("contrast")) {
  section("Without Lattice, the amount is public");
  {
    const h = PLAIN.steps.supply.tx;
    await load(h);
    check(R(h).status === "0x1" && lc(T(h).to) === vU && BigInt(PLAIN.amount) === BigInt(V.run.deposits.A) * 10n ** 12n && blob(h).includes(BigInt(PLAIN.amount).toString(16).padStart(64, "0")), "control: the same 250 U straight into the same Venus market is in plain view", h);
  }
}

if (want("loop")) {
  section("Two wallets, the full loop");
  await side("in", {
    joins: [S["A-join"].tx, S["B-join"].tx], dispatch: S["deposit-dispatch"].tx, settle: S["deposit-settle"].tx,
    claims: [S["A-claim"].tx, S["B-claim"].tx], total: S["deposit-settle"].total, deposits: [V.run.deposits.A, V.run.deposits.B],
  }, false);
  await load(S["A-wrap"].tx);
  check(blob(S["A-wrap"].tx).includes(BigInt(S["A-wrap"].amount).toString(16).padStart(32, "0")), "control: the amount IS public when U is first made private", "300 U");
  await side("out", {
    joins: [S["A-exit-join"].tx, S["B-exit-join"].tx], dispatch: S["exit-dispatch"].tx, settle: S["exit-settle"].tx,
    claims: [S["A-exit-claim"].tx, S["B-exit-claim"].tx], total: S["exit-settle"].total,
  }, true);
  const got = [S["A-exit-claim"].received, S["B-exit-claim"].received];
  check(BigInt(got[0]) > BigInt(V.run.deposits.A) && BigInt(got[1]) > BigInt(V.run.deposits.B), "recorded: both wallets got back more than they put in", got.map(U).join(" and "));
  check(/NotEntitled/.test(S["not-readable"].refused), "recorded: one depositor asked for the other's balance and Zama refused");
}

if (want("app")) {
  section("In the app, with two browser wallets");
  await side("app, in", APP.in, false);
  await side("app, out", APP.out, true);
  check(APP.in.joins.every((h, i) => lc(T(h).from) === lc(APP.wallets[i])), "each deposit came from its own browser wallet", APP.viewports.join(" and "));
  {
    const x = APP.share;
    await Promise.all([load(x.grant), load(x.revoke)]);
    for (const [h, sel, what] of [[x.grant, GRANT, "shared the position from the app"], [x.revoke, REVOKE, "took it back in the app"]])
      check(R(h).status === "0x1" && lc(T(h).to) === ACL && lc(T(h).from) === lc(APP.wallets[0]) && T(h).input.startsWith(sel) && lc(T(h).input).includes(lc(APP.wallets[1]).slice(2)) && lc(T(h).input).includes(at.cvU.slice(2)), `one wallet ${what}`, h);
    check(x.readerSaw === x.ownerSaw && x.afterRevoke === "refused", "recorded: the other wallet read the same number on its screen, then was refused", x.readerSaw);
  }
}

if (want("app")) {
  section("Private U back into plain U, in the app");
  await Promise.all([load(OFF.request), load(OFF.finish)]);
  check([[OFF.request, UNWRAP], [OFF.finish, FINISH]].every(([h, sel]) => R(h).status === "0x1" && lc(T(h).from) === lc(OFF.wallet) && lc(T(h).to) === at.cU && T(h).input.startsWith(sel)), "one wallet asked for it and finished it, on the cU contract", OFF.request);
  check(R(OFF.finish).logs.some((l) => lc(l.address) === lc(V.market.asset) && l.topics[0] === TRANSFER && l.topics[2].endsWith(lc(OFF.wallet).slice(2)) && BigInt(l.data) === BigInt(OFF.amount) * 10n ** 12n), "that wallet received exactly the plain U, and the amount IS public", U(OFF.amount));
}

if (want("sharing")) {
  section("Shared with one reader, then taken back");
  {
    const s = SH.steps, A = lc(SH.wallets.A), reader = lc(SH.wallets.reader);
    await side("share run, in", {
      joins: [s["A-join"].tx, s["B-join"].tx], dispatch: s.dispatch.tx, settle: s.settle.tx, claims: [s["A-claim"].tx],
      total: s.settle.total, deposits: [SH.deposits.A, SH.deposits.B],
    }, false);
    for (const [name, h, sel] of [["share", s.share.tx, GRANT], ["take back", s.revoke.tx, REVOKE], ["share again, for an hour", s["share-hour"].tx, GRANT]]) {
      await load(h);
      const t = T(h), input = lc(t.input);
      check(R(h).status === "0x1" && lc(t.from) === A && lc(t.to) === ACL && input.startsWith(sel) && input.includes(at.cvU.slice(2)) && input.includes(reader.slice(2)),
        `${name}: sent by the owner to Zama's access contract, for this vault and this reader`, h);
    }
    const block = (h) => BigInt(R(h).blockNumber);
    check(block(s.share.tx) < block(s.revoke.tx) && block(s.revoke.tx) < block(s["share-hour"].tx), "in that order");
    check(!s["reader-before"].ok && s["reader-reads"].ok && s["reader-reads"].shares === s["A-reads"].shares && !s["reader-after"].ok,
      "recorded: refused before, read the owner's exact number while shared, refused after");
    if (s["after-expiry"]) check(!s["after-expiry"].ok && Date.parse(s["after-expiry"].at) > Date.parse(s["share-hour"].expires), "recorded: the one-hour share ended by itself, and the reader was refused");
  }
}

console.log(`\n${passed} passed, ${failed} failed`);

if (process.argv.includes("--readme") && !asked.length) {
  const s = SH.steps;
  const rows = [
    ["Make 300 U private", S["A-wrap"].tx], ["Deposit, encrypted", S["A-join"].tx], ["Send the group on", S["deposit-dispatch"].tx],
    ["Supply the total to Venus", S["deposit-settle"].tx], ["Get your private share", S["A-claim"].tx], ["Ask to withdraw, encrypted", S["A-exit-join"].tx],
    ["Get your private U back", S["A-exit-claim"].tx], ["Share your position", s.share.tx], ["Take it back", s.revoke.tx],
  ];
  for (const [, h] of rows) await load(h);
  const block = [
    "<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->",
    "| Action | Gas used | Transaction |", "|---|---:|---|",
    ...rows.map(([n, h]) => `| ${n} | ${Number(BigInt(R(h).gasUsed)).toLocaleString("en-US")} | [${h.slice(0, 10)}…](https://testnet.bscscan.com/tx/${h}) |`),
    "", `On-chain checks by \`node evidence/verify.mjs\`: **${passed} passed, ${failed} failed** (${new Date().toISOString().slice(0, 10)}).`,
    "<!-- measured:end -->",
  ].join("\n");
  const f = join(ROOT, "README.md"), text = readFileSync(f, "utf8");
  const re = /<!-- measured:start[\s\S]*?<!-- measured:end -->/;
  if (!re.test(text)) throw new Error("README.md has no measured block");
  writeFileSync(f, text.replace(re, () => block));
  console.log("README.md measured block rewritten");
}
process.exit(failed ? 1 : 0);
