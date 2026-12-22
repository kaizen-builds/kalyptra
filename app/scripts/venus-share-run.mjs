// Share a position in the Venus vault, then take it back, on BSC testnet (97).
//   A and B deposit into one batch, A claims, A shares the position with a
//   reader through Zama's ACL, the reader decrypts it, A revokes, and the
//   reader's next read is refused. A then shares for about an hour and leaves
//   it: run again with CHECK_EXPIRY=1 later to see that access end by itself.
//   No contract is changed. Sharing lets someone read, never move funds.
//
//   A_KEY_FILE=... B_KEY_FILE=... READER_KEY_FILE=... STATE_FILE=... node scripts/venus-share-run.mjs
//
// Keys live outside the repo and are never printed. Progress is saved after
// every step. Writes contracts/deployments/venus-share.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http, parseAbi, parseEventLogs } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const V = JSON.parse(fs.readFileSync(path.join(ROOT, "contracts/deployments/venus-vault.json"), "utf8"));
const RECORD = path.join(ROOT, "contracts/deployments/venus-share.json");
const RPC = process.env.RPC_BSC_TESTNET ?? "https://bsc-testnet.bnbchain.org";
const { A_KEY_FILE, B_KEY_FILE, READER_KEY_FILE, STATE_FILE, CHECK_EXPIRY } = process.env;
if (!A_KEY_FILE || !B_KEY_FILE || !READER_KEY_FILE || !STATE_FILE) throw new Error("set the key files and STATE_FILE");
const cU = V.contracts.cU.address, cvU = V.contracts.cvU.address, DEP = V.contracts.depositBatcher.address, ASSET = V.market.asset;
const W = 10n ** 18n, C = 10n ** 6n;
const AMOUNT = { A: 370n * C, B: 130n * C };

const ABI = parseAbi([
  "function faucet(uint256)", "function approve(address,uint256) returns (bool)", "function wrap(address,uint256) returns (bytes32)",
  "function confidentialTransferAndCall(address,bytes32,bytes,bytes) returns (bytes32)", "function confidentialBalanceOf(address) view returns (bytes32)",
  "function readyAt(uint256) view returns (uint256)", "function unwrapRequestId(uint256) view returns (bytes32)", "function unwrapAmount(bytes32) view returns (bytes32)",
  "function dispatchBatch()", "function dispatchBatchCallback(uint256,uint64,bytes)", "function claim(uint256,address) returns (bytes32)", "function currentBatchId() view returns (uint256)",
]);
const joinedAbi = JSON.parse(fs.readFileSync(path.join(ROOT, "contracts/artifacts/contracts/venus/VenusBatcher.sol/VenusDepositBatcher.json"), "utf8")).abi;

const state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) : {};
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC, { retryCount: 5 }) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(fn, tries = 8, ms = 4000) { for (let t = 1; ; t++) { try { return await fn(); } catch (e) { if (t >= tries) throw e; await sleep(ms); } } }
function wallet(file) {
  const key = fs.readFileSync(file, "utf8").trim();
  const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
  const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(RPC, { retryCount: 5 }) });
  const chain = { ...fheBscTestnet, network: RPC };
  const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient, relayers: { [chain.id]: node() } }));
  return { account, address: account.address, walletClient, sdk };
}
const A = wallet(A_KEY_FILE), B = wallet(B_KEY_FILE), R = wallet(READER_KEY_FILE);
for (const [n, w] of [["A", A], ["B", B], ["reader", R]]) console.log(n, w.address, Number(await pub.getBalance({ address: w.address })) / 1e18, "tBNB");
async function send(w, address, functionName, args) {
  const gas = await retry(() => pub.estimateContractGas({ address, abi: ABI, functionName, args, account: w.account }));
  const hash = await w.walletClient.writeContract({ address, abi: ABI, functionName, args, gas: (gas * 3n) / 2n });
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (r.status !== "success") throw new Error(`reverted: ${hash}`);
  return r;
}
const read = (address, functionName, args = []) => retry(() => pub.readContract({ address, abi: ABI, functionName, args }));
async function step(name, fn) {
  if (state[name]) return state[name];
  state[name] = { ...(await fn()), at: new Date().toISOString() };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1), { mode: 0o600 });
  console.log(`ok ${name} ${JSON.stringify(state[name])}`);
  return state[name];
}
const record = () => fs.writeFileSync(RECORD, JSON.stringify({
  chainId: 97, how: "app/scripts/venus-share-run.mjs with Zama's official SDK (Node relayer)", token: cvU,
  wallets: { A: A.address, B: B.address, reader: R.address }, deposits: { A: String(AMOUNT.A), B: String(AMOUNT.B) }, steps: state,
}, null, 2) + "\n");

const own = (w, token, handle) => retry(async () => {
  await w.sdk.permits.grantPermit([token]);
  return BigInt((await w.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: token }]))[handle]);
}, 6, 6000);
const share = async () => read(cvU, "confidentialBalanceOf", [A.address]);
async function readerTry(waitForPropagation) {
  const handle = await share();
  try {
    const out = await R.sdk.decryption.delegatedDecryptValues([{ encryptedValue: handle, contractAddress: cvU }], A.address, { waitForPropagation });
    return { ok: true, shares: String(out[handle]) };
  } catch (e) { return { ok: false, error: `${e?.name ?? "Error"}: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}` }; }
}
const grant = async (ms) => {
  const expires = new Date(Date.now() + ms);
  const g = await A.sdk.delegations.delegateDecryption({ contractAddress: cvU, delegateAddress: R.address, expirationDate: expires });
  return { tx: g.txHash ?? g.hash, expires: expires.toISOString() };
};
async function untilRead(what) {
  let r = { ok: false };
  for (let t = 0; t < 8 && !r.ok; t++) { r = await readerTry(true); if (!r.ok) await sleep(8000); }
  if (!r.ok) throw new Error(`${what}: ${r.error}`);
  return r;
}

if (CHECK_EXPIRY) {
  const end = Date.parse(state["share-hour"].expires);
  await sleep(Math.max(0, end - Date.now()) + 60_000);
  await step("after-expiry", async () => {
    let r = { ok: true };
    for (let t = 0; t < 20 && r.ok; t++) { r = await readerTry(false); if (r.ok) await sleep(15_000); }
    if (r.ok) throw new Error("the reader can still read after the expiry");
    return r;
  });
  record();
  process.exit(0);
}

for (const [n, w] of [["A", A], ["B", B]]) {
  await step(`${n}-wrap`, async () => {
    const amount = 500n * W;
    const f = await send(w, ASSET, "faucet", [amount]);
    const a = await send(w, ASSET, "approve", [cU, amount]);
    const r = await send(w, cU, "wrap", [w.address, amount]);
    return { faucetTx: f.transactionHash, approveTx: a.transactionHash, tx: r.transactionHash, amount: String(amount) };
  });
}
for (const [n, w] of [["A", A], ["B", B]]) {
  await step(`${n}-join`, async () => {
    const e = await retry(() => w.sdk.encrypt({ values: [{ value: AMOUNT[n], type: "euint64" }], contractAddress: cU, userAddress: w.address }), 4, 6000);
    const r = await send(w, cU, "confidentialTransferAndCall", [DEP, e.encryptedValues[0], e.inputProof, "0x"]);
    const [log] = parseEventLogs({ abi: joinedAbi, logs: r.logs, eventName: "Joined" });
    return { tx: r.transactionHash, batchId: Number(log.args.batchId) };
  });
}
const id = BigInt(state["A-join"].batchId);
if (state["B-join"].batchId !== Number(id)) throw new Error("the wallets landed in different batches");
await step("dispatch", async () => {
  await sleep(Math.max(0, Number(await read(DEP, "readyAt", [id])) * 1000 - Date.now()) + 6000);
  return { tx: (await send(B, DEP, "dispatchBatch", [])).transactionHash };
});
await step("settle", async () => {
  const handle = await read(cU, "unwrapAmount", [await read(DEP, "unwrapRequestId", [id])]);
  const out = await retry(() => B.sdk.decryption.decryptPublicValues([handle]), 10, 6000);
  const total = BigInt(out.clearValues[handle]);
  return { tx: (await send(B, DEP, "dispatchBatchCallback", [id, total, out.decryptionProof])).transactionHash, total: String(total) };
});
await step("A-claim", async () => ({ tx: (await send(A, DEP, "claim", [id, A.address])).transactionHash }));
await step("A-reads", async () => { await sleep(4000); return { shares: String(await own(A, cvU, await share())) }; });
await step("reader-before", async () => { const r = await readerTry(false); if (r.ok) throw new Error("readable before sharing"); return r; });
await step("share", () => grant(2 * 3600_000));
await step("reader-reads", () => untilRead("the reader could not read"));
await step("revoke", async () => { const v = await A.sdk.delegations.revokeDelegation({ contractAddress: cvU, delegateAddress: R.address }); return { tx: v.txHash ?? v.hash }; });
await step("reader-after", async () => {
  let r = { ok: true };
  for (let t = 0; t < 15 && r.ok; t++) { await sleep(8000); r = await readerTry(false); }
  if (r.ok) throw new Error("the reader can still read after the revoke");
  return r;
});
await step("share-hour", () => grant(65 * 60_000));
await step("reader-reads-again", () => untilRead("the reader could not read the second share"));
record();
console.log(state["A-reads"].shares === state["reader-reads"].shares ? "PASS" : "FAIL: the reader saw a different number");
process.exit(0);
