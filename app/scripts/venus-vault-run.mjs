// Deploy the Venus vault on BSC testnet (97) and run it end to end with two
// wallets against the real Venus Core Pool testnet market for U.
//
//   A_KEY_FILE=/path/a.key B_KEY_FILE=/path/b.key STATE_FILE=/path/state.json \
//   node scripts/venus-vault-run.mjs
//
// Build first: cd contracts && npx hardhat build --build-profile production
// A deploys, but gets no rights: the contracts have no owner. Progress is saved
// after every step, so a rerun resumes. The public record is written to
// contracts/deployments/venus-vault.json. No key is ever printed.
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
const RECORD = path.join(ROOT, "contracts/deployments/venus-vault.json");
const art = (file, name) =>
  JSON.parse(fs.readFileSync(path.join(ROOT, `contracts/artifacts/contracts/venus/${file}.sol/${name}.json`), "utf8"));
const RPC = process.env.RPC_BSC_TESTNET ?? "https://bsc-testnet.bnbchain.org";
const { A_KEY_FILE, B_KEY_FILE, STATE_FILE } = process.env;
if (!A_KEY_FILE || !B_KEY_FILE || !STATE_FILE) throw new Error("set A_KEY_FILE, B_KEY_FILE and STATE_FILE");

const ASSET = "0x180Bc1a9843A65D4116e44886FD3558515a56A49"; // Venus's test U, 18 decimals
const VTOKEN = "0x93969F17d4c1C7B22000eA26D5C2766E0f616D90"; // vU, Core Pool testnet
const MIN_AGE = 120, MAX_WAIT = 600, MIN_JOINERS = 2;
const W = 10n ** 18n, C = 10n ** 6n;
const DEPOSITS = { A: 250n * C, B: 100n * C };

const ERC20 = parseAbi([
  "function faucet(uint256)", "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function exchangeRateStored() view returns (uint256)",
  "function supplyRatePerBlock() view returns (uint256)",
]);
const wrapperArt = art("LatticeWrapper", "LatticeWrapper");
const depArt = art("VenusBatcher", "VenusDepositBatcher");
const redArt = art("VenusBatcher", "VenusRedeemBatcher");

const state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) : { steps: {} };
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC, { retryCount: 5 }) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(fn, tries = 8, ms = 4000) {
  for (let t = 1; ; t++) {
    try { return await fn(); } catch (e) { if (t >= tries) throw e; await sleep(ms); }
  }
}
function wallet(file) {
  const key = fs.readFileSync(file, "utf8").trim();
  const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
  const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(RPC, { retryCount: 5 }) });
  const chain = { ...fheBscTestnet, network: RPC };
  const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient: pub, walletClient, relayers: { [chain.id]: node() } }));
  return { account, address: account.address, walletClient, sdk };
}
const A = wallet(A_KEY_FILE), B = wallet(B_KEY_FILE);
const people = { A, B };

async function confirm(hash) {
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (r.status !== "success") throw new Error(`reverted: ${hash}`);
  return r;
}
async function send(w, address, abi, functionName, args) {
  // Simulation can hit an RPC node a block behind; retry before giving up.
  const gas = await retry(() => pub.estimateContractGas({ address, abi, functionName, args, account: w.account }));
  const hash = await w.walletClient.writeContract({ address, abi, functionName, args, gas: (gas * 3n) / 2n });
  return confirm(hash);
}
const read = (address, abi, functionName, args = []) => retry(() => pub.readContract({ address, abi, functionName, args }));
async function step(name, fn) {
  if (state.steps[name]) return state.steps[name];
  const out = await fn();
  state.steps[name] = { ...out, at: new Date().toISOString() };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
  console.log(`ok ${name} ${JSON.stringify(out)}`);
  return state.steps[name];
}
const deploy = (name, a, args) => step(name, async () => {
  const hash = await A.walletClient.deployContract({ abi: a.abi, bytecode: a.bytecode, args });
  const r = await confirm(hash);
  return { tx: hash, address: r.contractAddress, block: Number(r.blockNumber), gas: Number(r.gasUsed), args };
});
async function decryptAs(w, contract, handle) {
  return retry(async () => {
    await w.sdk.permits.grantPermit([contract]);
    const out = await w.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: contract }]);
    return BigInt(out[handle]);
  }, 6, 6000);
}
const balanceOf = async (w, token) =>
  decryptAs(w, token, await read(token, wrapperArt.abi, "confidentialBalanceOf", [w.address]));

for (const w of [A, B]) console.log(w.address, Number(await pub.getBalance({ address: w.address })) / 1e18, "tBNB");

const cU = (await deploy("deploy-cU", wrapperArt, [ASSET, "Lattice Confidential U", "cU"])).address;
const cvU = (await deploy("deploy-cvU", wrapperArt, [VTOKEN, "Lattice Confidential vU", "cvU"])).address;
const dep = (await deploy("deploy-deposit", depArt, [cU, cvU, MIN_AGE, MAX_WAIT, MIN_JOINERS])).address;
const red = (await deploy("deploy-redeem", redArt, [cvU, cU, MIN_AGE, MAX_WAIT, MIN_JOINERS])).address;

async function join(w, token, batcher, value) {
  const e = await retry(() => w.sdk.encrypt({ values: [{ value, type: "euint64" }], contractAddress: token, userAddress: w.address }), 4, 6000);
  const r = await send(w, token, wrapperArt.abi, "confidentialTransferAndCall", [batcher, e.encryptedValues[0], e.inputProof, "0x"]);
  const [log] = parseEventLogs({ abi: depArt.abi, logs: r.logs, eventName: "Joined" });
  return { tx: r.transactionHash, batchId: Number(log.args.batchId), gas: Number(r.gasUsed) };
}
async function settle(prefix, batcher, id) {
  await step(`${prefix}-dispatch`, async () => {
    const ready = Number(await read(batcher, depArt.abi, "readyAt", [BigInt(id)]));
    await sleep(Math.max(0, ready * 1000 - Date.now()) + 6000);
    const r = await send(A, batcher, depArt.abi, "dispatchBatch", []);
    return { tx: r.transactionHash, gas: Number(r.gasUsed) };
  });
  return step(`${prefix}-settle`, async () => {
    const t0 = Date.now();
    const from = await read(batcher, depArt.abi, "fromToken");
    const request = await read(batcher, depArt.abi, "unwrapRequestId", [BigInt(id)]);
    const handle = await read(from, wrapperArt.abi, "unwrapAmount", [request]);
    const out = await retry(() => A.sdk.decryption.decryptPublicValues([handle]), 10, 6000);
    const total = BigInt(out.clearValues[handle]);
    const seconds = Math.round((Date.now() - t0) / 1000);
    const r = await send(A, batcher, depArt.abi, "dispatchBatchCallback", [BigInt(id), total, out.decryptionProof]);
    const [log] = parseEventLogs({ abi: depArt.abi, logs: r.logs, eventName: "BatchFinalized" });
    return { tx: r.transactionHash, total: String(total), rate: String(log.args.exchangeRate), decryptSeconds: seconds, gas: Number(r.gasUsed) };
  });
}

for (const [n, w] of Object.entries(people)) {
  await step(`${n}-wrap`, async () => {
    const amount = (DEPOSITS[n] / C + 50n) * W; // wrap 50 more than goes in
    const f = await send(w, ASSET, ERC20, "faucet", [amount]);
    const a = await send(w, ASSET, ERC20, "approve", [cU, amount]);
    const r = await send(w, cU, wrapperArt.abi, "wrap", [w.address, amount]);
    return { faucetTx: f.transactionHash, approveTx: a.transactionHash, tx: r.transactionHash, amount: String(amount) };
  });
  await step(`${n}-join`, () => join(w, cU, dep, DEPOSITS[n]));
}
const depId = state.steps["A-join"].batchId;
if (state.steps["B-join"].batchId !== depId) throw new Error("wallets landed in different batches");
await settle("deposit", dep, depId);
for (const [n, w] of Object.entries(people)) {
  await step(`${n}-claim`, async () => {
    const r = await send(w, dep, depArt.abi, "claim", [BigInt(depId), w.address]);
    return { tx: r.transactionHash, shares: String(await balanceOf(w, cvU)) };
  });
}
await step("not-readable", async () => {
  // B asks for A's share balance. Zama's network must refuse.
  const handle = await read(cvU, wrapperArt.abi, "confidentialBalanceOf", [A.address]);
  await B.sdk.permits.grantPermit([cvU]);
  try {
    await B.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: cvU }]);
  } catch (e) { return { reader: B.address, refused: `${e.name}: ${e.message}`.slice(0, 200) }; }
  throw new Error("B could read A's balance");
});
for (const [n, w] of Object.entries(people)) {
  await step(`${n}-exit-join`, () => join(w, cvU, red, BigInt(state.steps[`${n}-claim`].shares)));
}
const redId = state.steps["A-exit-join"].batchId;
if (state.steps["B-exit-join"].batchId !== redId) throw new Error("wallets landed in different exit batches");
await settle("exit", red, redId);
for (const [n, w] of Object.entries(people)) {
  await step(`${n}-exit-claim`, async () => {
    const before = await balanceOf(w, cU);
    const r = await send(w, red, depArt.abi, "claim", [BigInt(redId), w.address]);
    let after = before;
    for (let t = 0; t < 10 && after === before; t++) { await sleep(3000); after = await balanceOf(w, cU); }
    return { tx: r.transactionHash, received: String(after - before) };
  });
}

const S = state.steps;
const strip = (o) => o;
fs.writeFileSync(RECORD, JSON.stringify({
  chainId: 97, network: "BNB Smart Chain testnet", explorer: "https://testnet.bscscan.com",
  market: { venue: "Venus Core Pool (testnet)", asset: ASSET, vToken: VTOKEN },
  contracts: {
    cU: strip(S["deploy-cU"]), cvU: strip(S["deploy-cvU"]),
    depositBatcher: strip(S["deploy-deposit"]), redeemBatcher: strip(S["deploy-redeem"]),
  },
  settings: { minAgeSeconds: MIN_AGE, maxWaitSeconds: MAX_WAIT, minJoiners: MIN_JOINERS },
  run: {
    how: "app/scripts/venus-vault-run.mjs with Zama's official SDK (Node relayer)",
    wallets: { A: A.address, B: B.address },
    deposits: { A: String(DEPOSITS.A), B: String(DEPOSITS.B) },
    steps: Object.fromEntries(Object.entries(S).filter(([k]) => !k.startsWith("deploy-"))),
  },
}, null, 2) + "\n");
console.log("record written");
process.exit(0);
