// Deploy LatticeYieldGate on BSC testnet (97), create the catalogue vaults
// plus a short-lock proof vault, fund reserves, and run the full gate loop
// from a fresh wallet: refusals, deposits, auditor read, exit.
//
//   DEPLOYER_KEY_FILE=/path/deployer.key KEYS_FILE=/path/gate-keys.json \
//   STATE_FILE=/path/gate-state.json node scripts/gate-live-run.mjs
//
// The deployer becomes curator. KEYS_FILE (auditor, fresh, stranger test
// wallets) is created if missing and must live outside the repo. Progress is
// saved to STATE_FILE after every step, so a rerun resumes. The public record
// is written to contracts/deployments/yield-gate.json. No key is ever printed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  http,
  keccak256,
  parseAbi,
  parseEther,
  stringToHex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RECORD = path.join(ROOT, "contracts/deployments/yield-gate.json");
const ARTIFACT = path.join(ROOT, "contracts/artifacts/contracts/LatticeYieldGate.sol/LatticeYieldGate.json");
// bnbchain.org rate-limits (403) under this script's call volume.
const RPC = process.env.RPC_BSC_TESTNET ?? "https://bsc-testnet-rpc.publicnode.com";
const { DEPLOYER_KEY_FILE, KEYS_FILE, STATE_FILE } = process.env;
if (!DEPLOYER_KEY_FILE || !KEYS_FILE || !STATE_FILE) throw new Error("set DEPLOYER_KEY_FILE, KEYS_FILE and STATE_FILE");

const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const U = 1_000_000n;
const DAY = 86_400;

const GATE_ABI = parseAbi([
  "function token() view returns (address)",
  "function vaultCount() view returns (uint256)",
  "function createVault((string name, uint16 apyBps, uint8 risk, uint32 lockSeconds, uint16 entryFeeBps, uint16 exitFeeBps, bool gated, address auditor, bytes32 strategyCommitment, uint64 minTicket) t) returns (uint256)",
  "function setEligible(uint256 vaultId, address[] accounts, bool eligible)",
  "function fundReserve(uint256 vaultId, bytes32 encryptedAmount, bytes inputProof)",
  "function deposit(uint256 vaultId, bytes32 encryptedAmount, bytes inputProof)",
  "function exit(uint256 vaultId)",
  "function positionOf(uint256 vaultId, address account) view returns (bytes32)",
  "function reserveOf(uint256 vaultId) view returns (bytes32)",
  "function lastTicketOk(uint256 vaultId, address account) view returns (bytes32)",
  "function isEligible(uint256 vaultId, address account) view returns (bool)",
  "function unlockAt(uint256 vaultId, address account) view returns (uint64)",
  "function getVault(uint256 vaultId) view returns (((string name, uint16 apyBps, uint8 risk, uint32 lockSeconds, uint16 entryFeeBps, uint16 exitFeeBps, bool gated, address auditor, bytes32 strategyCommitment, uint64 minTicket) terms, address curator, bool paused, uint32 depositors))",
  "error NotEligible(uint256 vaultId, address account)",
  "error VaultPaused(uint256 vaultId)",
  "error Locked(uint64 until)",
  "error NoPosition()",
  "error NotCurator()",
]);
const USDC_ABI = parseAbi(["function mint(address to, uint256 amount)"]);

// Catalogue terms. These mirror app/src/lib/vaults.ts exactly; the
// composition strings hash to the on-chain strategy commitments.
const CATALOGUE = [
  {
    name: "Hestia", apyBps: 480, risk: 0, lockSeconds: DAY, entryFeeBps: 0, exitFeeBps: 10,
    gated: false, auditor: true, minTicket: 10n * U, reserve: 500n * U,
    composition: "Hestia v1 | MOCK, nothing is invested | 72% short-dated government bills, 28% cash buffer | rebalance weekly | salt 7f3a91",
  },
  {
    name: "Ploutos", apyBps: 950, risk: 1, lockSeconds: 30 * DAY, entryFeeBps: 25, exitFeeBps: 50,
    gated: true, auditor: true, minTicket: 1_000n * U, reserve: 1_000n * U,
    composition: "Ploutos v1 | MOCK, nothing is invested | 60% USDT supply on a lending market, 30% USDC supply on a lending market, 10% cash buffer | max 70% in one market | salt c41e02",
  },
  {
    name: "Hermes", apyBps: 1400, risk: 2, lockSeconds: 7 * DAY, entryFeeBps: 10, exitFeeBps: 30,
    gated: true, auditor: false, minTicket: 250n * U, reserve: 1_000n * U,
    composition: "Hermes v1 | MOCK, nothing is invested | 60% funding-rate carry, 40% hedged spot | max leverage 2x | salt 9be7d5",
  },
  {
    // Not in the catalogue. A 2-minute lock so anyone can watch a full
    // deposit and exit on chain without waiting a day.
    name: "Dokime", apyBps: 1400, risk: 0, lockSeconds: 120, entryFeeBps: 0, exitFeeBps: 10,
    gated: false, auditor: true, minTicket: 10n * U, reserve: 100n * U,
    composition: "Dokime v1 | MOCK proof vault, nothing is invested | 100% cash buffer | 2 minute lock so a full exit can be watched on chain | salt d0c1",
  },
];

const deployerKey = fs.readFileSync(DEPLOYER_KEY_FILE, "utf8").trim();
const keys = fs.existsSync(KEYS_FILE)
  ? JSON.parse(fs.readFileSync(KEYS_FILE, "utf8"))
  : { auditor: generatePrivateKey(), fresh: generatePrivateKey(), stranger: generatePrivateKey() };
fs.writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 1), { mode: 0o600 });
const state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) : { steps: {} };
const save = () => fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1), { mode: 0o600 });

const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
function wallet(key) {
  const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
  const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
  const chain = { ...fheBscTestnet, network: RPC };
  const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient, walletClient, relayers: { [chain.id]: node() } }));
  return { account, address: account.address, walletClient, sdk, cusdc: sdk.createWrappedToken(CUSDC) };
}
const CURATOR = wallet(deployerKey);
const AUDITOR = wallet(keys.auditor);
const FRESH = wallet(keys.fresh);
const STRANGER = wallet(keys.stranger);
console.log(`curator ${CURATOR.address}\nauditor ${AUDITOR.address}\nfresh   ${FRESH.address}\nstranger ${STRANGER.address}`);

async function confirm(hash, expectSuccess = true) {
  const r = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (expectSuccess && r.status !== "success") throw new Error(`reverted: ${hash}`);
  if (!expectSuccess && r.status === "success") throw new Error(`expected revert but succeeded: ${hash}`);
  return r;
}
async function send(w, request) {
  // FHE calls can use more gas than the estimate (createVault ran out at
  // exactly its estimate on 20 Dec 2026). Send double; unused gas refunds.
  let gas;
  try {
    gas = (await publicClient.estimateContractGas({ ...request, account: w.account })) * 2n;
  } catch { gas = 3_000_000n; }
  const hash = await w.walletClient.writeContract({ ...request, gas, account: w.account, chain: bscTestnet });
  return { hash, receipt: await confirm(hash) };
}
/** Send a call that must revert on chain, so the refusal has a real tx hash. */
async function sendExpectRevert(w, functionName, args) {
  const data = encodeFunctionData({ abi: GATE_ABI, functionName, args });
  const hash = await w.walletClient.sendTransaction({ to: GATE, data, gas: 600_000n, account: w.account, chain: bscTestnet });
  const receipt = await confirm(hash, false);
  return { tx: hash, block: Number(receipt.blockNumber), status: receipt.status };
}
async function step(name, fn) {
  if (state.steps[name]) { console.log(`skip  ${name}`); return state.steps[name]; }
  const t0 = Date.now();
  const out = await fn();
  state.steps[name] = { ...out, at: new Date().toISOString() };
  save();
  console.log(`ok    ${name}  ${JSON.stringify(out)}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  return state.steps[name];
}
async function encryptFor(w, value) {
  const res = await w.sdk.encrypt({ values: [{ value, type: "euint64" }], contractAddress: GATE, userAddress: w.address });
  return { handle: res.encryptedValues[0], inputProof: res.inputProof };
}
async function decryptAs(w, handle) {
  // The relayer/RPC pair is flaky under load; retry a few times.
  let lastErr;
  for (let t = 0; t < 4; t++) {
    try {
      await w.sdk.permits.grantPermit([GATE]);
      const out = await w.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: GATE }]);
      return out[handle];
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  throw lastErr;
}
async function read(functionName, args) {
  let lastErr;
  for (let t = 0; t < 4; t++) {
    try { return await publicClient.readContract({ address: GATE, abi: GATE_ABI, functionName, args }); }
    catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 4000)); }
  }
  throw lastErr;
}
const gateSend = (w, functionName, args) => send(w, { address: GATE, abi: GATE_ABI, functionName, args });

// ------------------------------------------------------------------- run
const bal = await publicClient.getBalance({ address: CURATOR.address });
console.log(`curator balance ${Number(bal) / 1e18} tBNB`);
if (bal < parseEther("0.01")) throw new Error("curator needs more tBNB");

const deploy = await step("deploy", async () => {
  const art = JSON.parse(fs.readFileSync(ARTIFACT, "utf8"));
  const hash = await CURATOR.walletClient.deployContract({ abi: art.abi, bytecode: art.bytecode, args: [CUSDC] });
  const r = await confirm(hash);
  return { tx: hash, address: r.contractAddress, block: Number(r.blockNumber) };
});
const GATE = deploy.address;
console.log(`gate ${GATE}`);

for (const [i, v] of CATALOGUE.entries()) {
  await step(`create-${v.name.toLowerCase()}`, async () => {
    const terms = {
      name: v.name, apyBps: v.apyBps, risk: v.risk, lockSeconds: v.lockSeconds,
      entryFeeBps: v.entryFeeBps, exitFeeBps: v.exitFeeBps, gated: v.gated,
      auditor: v.auditor ? AUDITOR.address : "0x0000000000000000000000000000000000000000",
      strategyCommitment: keccak256(stringToHex(v.composition)), minTicket: v.minTicket,
    };
    const { hash } = await gateSend(CURATOR, "createVault", [terms]);
    // Public RPCs lag a block or two behind the receipt; poll, don't fail.
    let count = 0n;
    for (let t = 0; t < 30 && Number(count) < i + 1; t++) {
      count = await read("vaultCount", []);
      if (Number(count) < i + 1) await new Promise((r) => setTimeout(r, 2000));
    }
    if (Number(count) !== i + 1) throw new Error(`vaultCount ${count}, expected ${i + 1}`);
    return { tx: hash, vaultId: i, commitment: terms.strategyCommitment };
  });
}

await step("gas-fresh-stranger", async () => {
  const a = await CURATOR.walletClient.sendTransaction({ to: FRESH.address, value: parseEther("0.01") });
  await confirm(a);
  const b = await CURATOR.walletClient.sendTransaction({ to: STRANGER.address, value: parseEther("0.005") });
  await confirm(b);
  return { freshTx: a, strangerTx: b };
});

await step("curator-mint-shield", async () => {
  const { hash } = await send(CURATOR, { address: USDC, abi: USDC_ABI, functionName: "mint", args: [CURATOR.address, 5_000n * U] });
  let approveTx = null, shieldTx = null;
  const res = await CURATOR.cusdc.shield(5_000n * U, {
    approvalStrategy: "exact",
    onApprovalSubmitted: (h) => (approveTx = h),
    onShieldSubmitted: (h) => (shieldTx = h),
  });
  return { mintTx: hash, approveTx, shieldTx: shieldTx ?? res.txHash };
});
await step("curator-operator", async () => {
  const until = Math.floor(Date.now() / 1000) + 3600;
  const res = await CURATOR.cusdc.setOperator(GATE, until);
  return { tx: res.txHash, until };
});
for (const [i, v] of CATALOGUE.entries()) {
  await step(`reserve-${v.name.toLowerCase()}`, async () => {
    const enc = await encryptFor(CURATOR, v.reserve);
    const { hash } = await gateSend(CURATOR, "fundReserve", [BigInt(i), enc.handle, enc.inputProof]);
    return { tx: hash, amount: String(v.reserve) };
  });
}
await step("eligible-fresh-ploutos", async () => {
  const { hash } = await gateSend(CURATOR, "setEligible", [1n, [FRESH.address], true]);
  return { tx: hash };
});

await step("fresh-mint-shield", async () => {
  const { hash } = await send(FRESH, { address: USDC, abi: USDC_ABI, functionName: "mint", args: [FRESH.address, 3_000n * U] });
  let approveTx = null, shieldTx = null;
  const res = await FRESH.cusdc.shield(3_000n * U, {
    approvalStrategy: "exact",
    onApprovalSubmitted: (h) => (approveTx = h),
    onShieldSubmitted: (h) => (shieldTx = h),
  });
  return { mintTx: hash, approveTx, shieldTx: shieldTx ?? res.txHash };
});
await step("fresh-operator", async () => {
  const until = Math.floor(Date.now() / 1000) + 3600;
  const res = await FRESH.cusdc.setOperator(GATE, until);
  return { tx: res.txHash, until };
});

// Refusal 1: stranger is not on the Ploutos allowlist.
await step("refusal-not-eligible", async () => {
  const enc = await encryptFor(STRANGER, 1_000n * U);
  return sendExpectRevert(STRANGER, "deposit", [1n, enc.handle, enc.inputProof]);
});
// Refusal 2 (encrypted): under the Hestia minimum, amount comes straight back.
await step("deposit-under-minimum", async () => {
  const enc = await encryptFor(FRESH, 5n * U);
  const { hash } = await gateSend(FRESH, "deposit", [0n, enc.handle, enc.inputProof]);
  const ok = await decryptAs(FRESH, await read("lastTicketOk", [0n, FRESH.address]));
  const pos = await decryptAs(FRESH, await read("positionOf", [0n, FRESH.address]));
  return { tx: hash, lastTicketOk: ok, positionAfter: String(pos) };
});
await step("deposit-hestia", async () => {
  const enc = await encryptFor(FRESH, 500n * U);
  const { hash } = await gateSend(FRESH, "deposit", [0n, enc.handle, enc.inputProof]);
  const pos = await decryptAs(FRESH, await read("positionOf", [0n, FRESH.address]));
  const ok = await decryptAs(FRESH, await read("lastTicketOk", [0n, FRESH.address]));
  return { tx: hash, position: String(pos), lastTicketOk: ok, unlockAt: String(await read("unlockAt", [0n, FRESH.address])) };
});
await step("deposit-ploutos", async () => {
  const enc = await encryptFor(FRESH, 1_000n * U);
  const { hash } = await gateSend(FRESH, "deposit", [1n, enc.handle, enc.inputProof]);
  const pos = await decryptAs(FRESH, await read("positionOf", [1n, FRESH.address]));
  return { tx: hash, position: String(pos) };
});
await step("auditor-reads-hestia", async () => {
  const pos = await decryptAs(AUDITOR, await read("positionOf", [0n, FRESH.address]));
  return { position: String(pos), reader: AUDITOR.address };
});
await step("curator-reads-reserve", async () => {
  const r = await decryptAs(CURATOR, await read("reserveOf", [0n]));
  return { reserve: String(r) };
});
// Refusal 3: exit Hestia before the 1-day lock ends.
await step("refusal-locked-exit", async () => sendExpectRevert(FRESH, "exit", [0n]));
// Refusal 4: exit Hermes with no position.
await step("refusal-no-position", async () => sendExpectRevert(FRESH, "exit", [2n]));
// Full exit on the proof vault.
await step("deposit-dokime", async () => {
  const enc = await encryptFor(FRESH, 100n * U);
  const { hash } = await gateSend(FRESH, "deposit", [3n, enc.handle, enc.inputProof]);
  return { tx: hash, unlockAt: String(await read("unlockAt", [3n, FRESH.address])) };
});
await step("exit-dokime", async () => {
  const unlock = Number(await read("unlockAt", [3n, FRESH.address]));
  const waitMs = unlock * 1000 - Date.now() + 5_000;
  if (waitMs > 0) { console.log(`waiting ${Math.ceil(waitMs / 1000)}s for Dokime lock`); await new Promise((r) => setTimeout(r, waitMs)); }
  const { hash } = await gateSend(FRESH, "exit", [3n]);
  const pos = await decryptAs(FRESH, await read("positionOf", [3n, FRESH.address]));
  return { tx: hash, positionAfter: String(pos) };
});

const vaults = [];
for (const [i, v] of CATALOGUE.entries()) {
  const onchain = await read("getVault", [BigInt(i)]);
  vaults.push({
    id: i, name: v.name, createTx: state.steps[`create-${v.name.toLowerCase()}`].tx,
    reserveTx: state.steps[`reserve-${v.name.toLowerCase()}`].tx, reserveFunded: String(v.reserve),
    terms: {
      apyBps: onchain.terms.apyBps, risk: onchain.terms.risk, lockSeconds: onchain.terms.lockSeconds,
      entryFeeBps: onchain.terms.entryFeeBps, exitFeeBps: onchain.terms.exitFeeBps, gated: onchain.terms.gated,
      auditor: onchain.terms.auditor, strategyCommitment: onchain.terms.strategyCommitment,
      minTicket: String(onchain.terms.minTicket),
    },
    curator: onchain.curator, depositors: onchain.depositors,
  });
}
const S = state.steps;
const record = {
  chainId: 97,
  network: "BNB Smart Chain testnet",
  explorer: "https://testnet.bscscan.com",
  gate: GATE,
  deployTx: S.deploy.tx,
  deployBlock: S.deploy.block,
  curator: CURATOR.address,
  auditor: AUDITOR.address,
  token: CUSDC,
  usdcMock: USDC,
  vaults,
  liveRun: {
    date: S.deploy.at.slice(0, 10),
    how: "app/scripts/gate-live-run.mjs with Zama's official SDK (@zama-fhe/sdk, Node relayer), fresh wallets",
    wallets: { fresh: FRESH.address, stranger: STRANGER.address },
    steps: [
      { step: "refusal-not-eligible", tx: S["refusal-not-eligible"].tx, detail: "stranger deposits into gated Ploutos, reverts NotEligible" },
      { step: "deposit-under-minimum", tx: S["deposit-under-minimum"].tx, detail: "5 cUSDC into Hestia (min 10): refunded in full, lastTicketOk decrypts false, position 0" },
      { step: "deposit-hestia", tx: S["deposit-hestia"].tx, detail: "500 cUSDC encrypted, position decrypts 500, lastTicketOk true" },
      { step: "deposit-ploutos", tx: S["deposit-ploutos"].tx, detail: "1000 cUSDC encrypted, position decrypts 997.5 after 0.25% entry fee" },
      { step: "auditor-reads-hestia", detail: `named auditor decrypts the fresh wallet's Hestia position: ${S["auditor-reads-hestia"].position} base units` },
      { step: "curator-reads-reserve", detail: `curator decrypts Hestia reserve: ${S["curator-reads-reserve"].reserve} base units` },
      { step: "refusal-locked-exit", tx: S["refusal-locked-exit"].tx, detail: "exit Hestia before 1-day lock, reverts Locked" },
      { step: "refusal-no-position", tx: S["refusal-no-position"].tx, detail: "exit Hermes with no position, reverts NoPosition" },
      { step: "deposit-dokime", tx: S["deposit-dokime"].tx, detail: "100 cUSDC into Dokime proof vault (2-minute lock)" },
      { step: "exit-dokime", tx: S["exit-dokime"].tx, detail: "exit after lock: principal plus simulated yield minus 0.10% exit fee, position decrypts 0" },
    ],
  },
  notes: [
    "Strategies are mocks. Nothing is invested. APY is simulated and paid from curator-funded reserves.",
    "Dokime (vault 3) is a proof vault with a 2-minute lock, not part of the app catalogue.",
    "The auditor is a testnet demo wallet; its key is held outside the repo so the auditor read can be demonstrated.",
  ],
};
fs.writeFileSync(RECORD, JSON.stringify(record, null, 2) + "\n");
console.log(`\nrecord written: ${path.relative(ROOT, RECORD)}\ngate ${GATE}`);
process.exit(0);
