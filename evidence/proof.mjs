#!/usr/bin/env node
// Writes docs/PROOF.md from the deployment records, so the page can't drift
// from them. With --check, fails if the page is out of date instead.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const rec = (f) => JSON.parse(readFileSync(join(ROOT, "contracts/deployments", f), "utf8"));
const V = rec("venus-vault.json"), A = rec("venus-app-run.json"), H = rec("venus-share.json"), P = rec("venus-plain.json"), O = rec("venus-unwrap.json");
const SCAN = "https://testnet.bscscan.com";
const tx = (h) => `[\`${h.slice(0, 6)}…${h.slice(-4)}\`](${SCAN}/tx/${h})`;
const addr = (a) => `[\`${a}\`](${SCAN}/address/${a})`;
const U = (v) => `${Number(v) / 1e6} U`;
const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---|").join("")}`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const S = V.run.steps, h = H.steps;
const name = { cU: "Private U (cU)", cvU: "Private vault share (cvU)", depositBatcher: "Deposits", redeemBatcher: "Withdrawals" };

const page = `# Proof on chain

<!-- Written by evidence/proof.mjs from contracts/deployments/*.json. Do not edit by hand. -->

Every transaction below is on BNB Chain testnet, chain 97. Open any of them on BscScan and look for the amount. The
amounts in these tables come from our own records. We tell them so you can check they are not on chain.

\`\`\`sh
git clone https://github.com/kaizen-builds/lattice && cd lattice
node evidence/verify.mjs          # re-reads every contract and transaction here. No keys, no installs
node evidence/proof.mjs --check   # this page matches the records
\`\`\`

## The same 250 U, twice

U is United Stables, a dollar stablecoin with its own market on Venus. Here it is free test money.

${table(["Deposit", "What anyone can read", "Transaction"], [
  ["Straight into Venus", "**250 U**, in the call, the transfer and Venus's event", tx(P.steps.supply.tx)],
  ["Through Lattice", "A wallet, a vault and a time. The amount is encrypted", tx(S["A-join"].tx)],
])}

## Contracts

${table(["Contract", "Address", "Deployed"], [
  ...Object.entries(V.contracts).map(([k, c]) => [name[k], addr(c.address), tx(c.tx)]),
  ["Venus's U market (vU)", addr(V.market.vToken), "by Venus"],
  ["U, United Stables", addr(V.market.asset), "by Venus's testnet"],
])}

## Two wallets, the full loop, 21 Dec 2026

Run by [\`venus-vault-run.mjs\`](../app/scripts/venus-vault-run.mjs) with Zama's SDK.

${table(["Step", "Wallet A", "Wallet B"], [
  ["Deposit, encrypted", `${U(V.run.deposits.A)}: ${tx(S["A-join"].tx)}`, `${U(V.run.deposits.B)}: ${tx(S["B-join"].tx)}`],
  ["Sent to Venus as one total", `**${U(S["deposit-settle"].total)}, public**: ${tx(S["deposit-settle"].tx)}`, "same transaction"],
  ["Get a private share", tx(S["A-claim"].tx), tx(S["B-claim"].tx)],
  ["B asks to read A's balance", "", "**refused** by Zama"],
  ["Ask to withdraw, encrypted", tx(S["A-exit-join"].tx), tx(S["B-exit-join"].tx)],
  ["Taken out of Venus", tx(S["exit-settle"].tx), "same transaction"],
  ["Get private U (cU) back", `**${U(S["A-exit-claim"].received)}**: ${tx(S["A-exit-claim"].tx)}`, `**${U(S["B-exit-claim"].received)}**: ${tx(S["B-exit-claim"].tx)}`],
])}

## Shared with one reader, then taken back, 22 Dec 2026

Run by [\`venus-share-run.mjs\`](../app/scripts/venus-share-run.mjs) on this vault. Sharing goes through Zama's access
contract, so no Lattice contract takes part.

${table(["Step", "Result", "Transaction"], [
  ["The reader asks before anything is shared", "refused", "no transaction"],
  ["The owner shares, with an end date", "", tx(h.share.tx)],
  ["The reader asks again", h["reader-reads"].shares === h["A-reads"].shares ? "reads the exact number the owner reads" : "MISMATCH", "no transaction"],
  ["The owner takes it back", "", tx(h.revoke.tx)],
  ["The reader asks once more", "refused", "no transaction"],
  ["The owner shares again, for about an hour", "the reader can read", tx(h["share-hour"].tx)],
  ["The hour ends and nobody does anything", h["after-expiry"] ? "**refused**, by itself" : "not recorded yet", "no transaction"],
])}

## All of it in the app, 22 Dec 2026

${A.how ?? "Two browser wallets."}

${table(["Step", A.viewports[0], A.viewports[1]], [
  ["Share the position with the other wallet", tx(A.share.grant), `reads **${A.share.readerSaw}**, the same number`],
  ["Take it back", tx(A.share.revoke), "**refused**"],
  ["Deposit, encrypted", `${U(A.in.deposits[0])}: ${tx(A.in.joins[0])}`, `${U(A.in.deposits[1])}: ${tx(A.in.joins[1])}`],
  ["Sent to Venus as one total", `**${U(A.in.total)}, public**: ${tx(A.in.settle)}`, "same transaction"],
  ["Get a private share", tx(A.in.claims[0]), tx(A.in.claims[1])],
  ["Ask to withdraw", tx(A.out.joins[0]), tx(A.out.joins[1])],
  ["Get private U (cU) back", tx(A.out.claims[0]), tx(A.out.claims[1])],
])}

## Private U back into plain U, 23 Dec 2026

${O.how} This step is public by design: plain U is an ordinary token.

${table(["Step", "What anyone can read", "Transaction"], [
  ["Ask to turn it back", "A wallet and a request", tx(O.request)],
  ["Get plain U", `**${U(O.amount)}**`, tx(O.finish)],
])}

## Not proven

- A run with MetaMask or a phone wallet. The app runs used a test wallet in a real browser. Steps to record one:
  [WALLET_RUN.md](submission/WALLET_RUN.md).
- More than two wallets in one group on the real chain.
- Venus refusing a deposit on the real chain. That path is covered by the contract tests only.
`;

const out = join(ROOT, "docs/PROOF.md");
if (process.argv.includes("--check")) {
  if (readFileSync(out, "utf8") !== page) { console.error("docs/PROOF.md is out of date. Run: node evidence/proof.mjs"); process.exit(1); }
  console.log("docs/PROOF.md matches the records");
} else {
  writeFileSync(out, page);
  console.log("docs/PROOF.md written");
}
