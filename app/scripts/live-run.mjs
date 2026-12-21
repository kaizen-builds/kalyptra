// The full Lattice loop on BSC testnet, with Zama's official SDK in Node:
// deploy the vault, get test USDC, make it private, send privately, fund the
// vault, run payroll, create and redeem a claim link, prove funds, cash out.
// It does what the app's buttons do, with the same contract calls.
//
//   KEYS_FILE=/path/outside/the/repo.json STATE_FILE=/path/state.json \
//   NODE_USE_ENV_PROXY=1 node scripts/live-run.mjs
//
// KEYS_FILE holds three test wallets: {"employer":{"key":"0x…"},
// "employeeB":{"key":"0x…"},"employeeC":{"key":"0x…"}}. Never commit it.
// The employer needs a little tBNB; the script sends employee B enough gas
// to redeem the claim link. Progress is saved to STATE_FILE after every
// step, so a rerun resumes instead of repeating a payment. The result is
// written as the "liveRun" record in contracts/deployments/bsc-testnet.json.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  http,
  keccak256,
  parseAbi,
  parseAbiParameters,
  parseEther,
  parseEventLogs,
  toHex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RECORD = path.join(ROOT, "contracts/deployments/bsc-testnet.json");
const ARTIFACT = path.join(ROOT, "contracts/artifacts/contracts/LatticePayments.sol/LatticePayments.json");
const RPC = process.env.RPC_BSC_TESTNET ?? "https://bsc-testnet.bnbchain.org";
const KEYS_FILE = process.env.KEYS_FILE;
const STATE_FILE = process.env.STATE_FILE;
if (!KEYS_FILE || !STATE_FILE) throw new Error("set KEYS_FILE and STATE_FILE");

const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const U = 1_000_000n; // 6 decimals

const VAULT_ABI = parseAbi([
  "function token() view returns (address)",
  "function vaultBalanceOf(address account) view returns (bytes32)",
  "function deposit(bytes32 encryptedAmount, bytes inputProof)",
  "function runPayroll(bytes32 runId, address[] recipients, bytes32[] encryptedAmounts, bytes[] inputProofs)",
  "function createClaim(bytes32 claimId, address boundTo, address ephemeral, uint64 expiry, bytes32 encryptedAmount, bytes inputProof)",
  "function claim(bytes32 secret, bytes signature)",
  "function createProof(uint64 threshold, uint64 lockSeconds) returns (uint256 proofId)",
  "function revealProof(uint256 proofId, bool outcome, bytes decryptionProof)",
  "function getProof(uint256 proofId) view returns (address holder, uint64 threshold, uint64 createdAt, uint64 expiresAt, bytes32 result, bool revealed, bool outcome)",
  "event ProofCreated(uint256 indexed proofId, address indexed holder, uint64 threshold, uint64 expiresAt)",
]);
const USDC_ABI = parseAbi(["function mint(address to, uint256 amount)"]);

const keys = JSON.parse(fs.readFileSync(KEYS_FILE, "utf8"));
const state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) : { steps: {} };
const save = () => fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1), { mode: 0o600 });

const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC) });

function wallet(name) {
  const account = privateKeyToAccount(keys[name].key);
  const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
  const chain = { ...fheBscTestnet, network: RPC };
  const sdk = new ZamaSDK(
    createConfig({ chains: [chain], publicClient, walletClient, relayers: { [chain.id]: node() } }),
  );
  return { name, account, address: account.address, walletClient, sdk, cusdc: sdk.createWrappedToken(CUSDC) };
}

const E = wallet("employer");
const B = wallet("employeeB");
const C = wallet("employeeC");

async function confirm(hash) {
  const r = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (r.status !== "success") throw new Error(`reverted: ${hash}`);
  return r;
}

async function send(w, request) {
  const hash = await w.walletClient.writeContract({ ...request, account: w.account, chain: bscTestnet });
  return { hash, receipt: await confirm(hash) };
}

/** Run a step once: skipped on a rerun if it already finished. */
async function step(name, fn) {
  if (state.steps[name]) {
    console.log(`skip  ${name} (done)`);
    return state.steps[name];
  }
  const t0 = Date.now();
  const out = await fn();
  state.steps[name] = { ...out, at: new Date().toISOString() };
  save();
  console.log(`ok    ${name}  ${JSON.stringify(out)}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  return state.steps[name];
}

async function encryptFor(w, vault, value) {
  const res = await w.sdk.encrypt({
    values: [{ value, type: "euint64" }],
    contractAddress: vault,
    userAddress: w.address,
  });
  return { handle: res.encryptedValues[0], inputProof: res.inputProof };
}

/** Decrypt a handle the wallet is allowed to read, with its own permit. */
async function decryptAs(w, contract, handle) {
  await w.sdk.permits.grantPermit([contract]);
  const out = await w.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: contract }]);
  return out[handle];
}

async function privateBalance(w) {
  const handle = await publicClient.readContract({
    address: CUSDC,
    abi: parseAbi(["function confidentialBalanceOf(address) view returns (bytes32)"]),
    functionName: "confidentialBalanceOf",
    args: [w.address],
  });
  return decryptAs(w, CUSDC, handle);
}

const usd = (v) => `${Number(v) / 1e6}`;

// ------------------------------------------------------------------- run

console.log(`employer ${E.address}\nemployee B ${B.address}\nemployee C ${C.address}`);

const deploy = await step("deploy", async () => {
  const art = JSON.parse(fs.readFileSync(ARTIFACT, "utf8"));
  const hash = await E.walletClient.deployContract({ abi: art.abi, bytecode: art.bytecode, args: [CUSDC] });
  const r = await confirm(hash);
  const token = await publicClient.readContract({ address: r.contractAddress, abi: VAULT_ABI, functionName: "token" });
  if (token.toLowerCase() !== CUSDC.toLowerCase()) throw new Error("vault token mismatch");
  return { tx: hash, address: r.contractAddress, block: Number(r.blockNumber) };
});
const VAULT = deploy.address;

await step("gas-for-B", async () => {
  const hash = await E.walletClient.sendTransaction({ to: B.address, value: parseEther("0.005") });
  await confirm(hash);
  return { tx: hash };
});

await step("mint", async () => {
  const { hash } = await send(E, { address: USDC, abi: USDC_ABI, functionName: "mint", args: [E.address, 1000n * U] });
  return { tx: hash };
});

await step("shield", async () => {
  let approveTx = null;
  let shieldTx = null;
  const res = await E.cusdc.shield(1000n * U, {
    approvalStrategy: "exact",
    onApprovalSubmitted: (h) => (approveTx = h),
    onShieldSubmitted: (h) => (shieldTx = h),
  });
  return { approveTx, tx: shieldTx ?? res.txHash };
});

await step("decrypt-balance", async () => ({ decrypted: String(await privateBalance(E)) }));

await step("private-send", async () => {
  const res = await E.cusdc.confidentialTransfer(B.address, 25n * U);
  return { tx: res.txHash, to: B.address };
});

await step("recipient-decrypt", async () => ({ decrypted: String(await privateBalance(B)) }));

await step("operator-grant", async () => {
  const until = Math.floor(Date.now() / 1000) + 600; // the app's 10 minutes
  const res = await E.cusdc.setOperator(VAULT, until);
  return { tx: res.txHash, until };
});

await step("vault-deposit", async () => {
  const enc = await encryptFor(E, VAULT, 600n * U);
  const { hash } = await send(E, { address: VAULT, abi: VAULT_ABI, functionName: "deposit", args: [enc.handle, enc.inputProof] });
  return { tx: hash };
});

const vaultHandle = () =>
  publicClient.readContract({ address: VAULT, abi: VAULT_ABI, functionName: "vaultBalanceOf", args: [E.address] });

await step("vault-balance-decrypt", async () => ({ decrypted: String(await decryptAs(E, VAULT, await vaultHandle())) }));

await step("payroll", async () => {
  const recipients = [B.address, C.address];
  const encs = [await encryptFor(E, VAULT, 100n * U), await encryptFor(E, VAULT, 150n * U)];
  const runId = keccak256(toHex(`${recipients.join(",")}|${E.address}|${Date.now()}`));
  const { hash } = await send(E, {
    address: VAULT,
    abi: VAULT_ABI,
    functionName: "runPayroll",
    args: [runId, recipients, encs.map((e) => e.handle), encs.map((e) => e.inputProof)],
  });
  return { tx: hash, runId, recipients };
});

await step("payroll-verify", async () => ({
  bDecrypted: String(await privateBalance(B)),
  cDecrypted: String(await privateBalance(C)),
}));

const created = await step("claim-create", async () => {
  // The operator from "operator-grant" must still be live (10 minutes).
  if (!(await E.cusdc.isOperator(E.address, VAULT))) throw new Error("operator expired: rerun from operator-grant");
  const secret = keccak256(toHex(crypto.randomUUID()));
  const claimId = keccak256(secret);
  const ephemeralKey = generatePrivateKey();
  const ephemeral = privateKeyToAccount(ephemeralKey);
  const expiry = BigInt(Math.floor(Date.now() / 1000)) + 86400n; // 1 day
  const enc = await encryptFor(E, VAULT, 50n * U);
  const { hash } = await send(E, {
    address: VAULT,
    abi: VAULT_ABI,
    functionName: "createClaim",
    args: [claimId, B.address, ephemeral.address, expiry, enc.handle, enc.inputProof],
  });
  // secret and ephemeralKey are what the link carries; they stay in STATE_FILE.
  return { tx: hash, claimId, boundTo: B.address, secret, ephemeralKey };
});

await step("claim-redeem", async () => {
  const ephemeral = privateKeyToAccount(created.ephemeralKey);
  const digest = keccak256(
    encodeAbiParameters(parseAbiParameters("bytes32, address, uint256, address"), [
      created.claimId,
      B.address,
      BigInt(bscTestnet.id),
      VAULT,
    ]),
  );
  const signature = await ephemeral.signMessage({ message: { raw: digest } });
  const { hash } = await send(B, { address: VAULT, abi: VAULT_ABI, functionName: "claim", args: [created.secret, signature] });
  return { tx: hash, claimant: B.address, bDecryptedAfter: String(await privateBalance(B)) };
});

const proof = await step("proof-create", async () => {
  const { hash, receipt } = await send(E, {
    address: VAULT,
    abi: VAULT_ABI,
    functionName: "createProof",
    args: [300n * U, 86400n], // 24 h, the shortest lock the app offers
  });
  const [ev] = parseEventLogs({ abi: VAULT_ABI, eventName: "ProofCreated", logs: receipt.logs });
  return { tx: hash, proofId: String(ev.args.proofId), vaultBalance: String(await decryptAs(E, VAULT, await vaultHandle())) };
});

await step("proof-reveal", async () => {
  const p = await publicClient.readContract({ address: VAULT, abi: VAULT_ABI, functionName: "getProof", args: [BigInt(proof.proofId)] });
  const handle = p[4];
  const res = await E.sdk.decryption.decryptPublicValues([handle]);
  const outcome = res.clearValues[handle];
  if (typeof outcome !== "boolean") throw new Error("unexpected decryption result");
  const { hash } = await send(E, {
    address: VAULT,
    abi: VAULT_ABI,
    functionName: "revealProof",
    args: [BigInt(proof.proofId), outcome, res.decryptionProof],
  });
  return { tx: hash, outcome };
});

await step("unshield", async () => {
  let unwrapTx = null;
  const res = await E.cusdc.unshield(10n * U, { onUnwrapSubmitted: (h) => (unwrapTx = h) });
  return { tx: res.txHash, unwrapTx };
});

// ------------------------------------------------------------ the record

const S = state.steps;
const date = S.deploy.at.slice(0, 10);
const record = JSON.parse(fs.readFileSync(RECORD, "utf8"));
record.contracts.latticeVault = VAULT;
record.latticeVaultDeployment = {
  address: VAULT,
  deployTx: S.deploy.tx,
  block: S.deploy.block,
  deployer: E.address,
  token: CUSDC,
};
record.liveRun = {
  date,
  how: "app/scripts/live-run.mjs: Zama's official SDK (@zama-fhe/sdk, Node relayer) and the app's contract calls",
  wallets: { employer: E.address, employeeB: B.address, employeeC: C.address },
  steps: [
    { step: "mint", tx: S.mint.tx, amount: "1000 USDC", publicBalance: "1000000000" },
    ...(S.shield.approveTx ? [{ step: "approve", tx: S.shield.approveTx, spender: CUSDC, amount: "1000 USDC" }] : []),
    { step: "shield", tx: S.shield.tx, amount: "1000 cUSDC" },
    { step: "decrypt-balance", decrypted: S["decrypt-balance"].decrypted, human: `${usd(S["decrypt-balance"].decrypted)} cUSDC` },
    { step: "private-send", tx: S["private-send"].tx, to: B.address, amount: "25 cUSDC (encrypted on-chain)" },
    { step: "recipient-decrypt", decrypted: S["recipient-decrypt"].decrypted, human: `${usd(S["recipient-decrypt"].decrypted)} cUSDC` },
    { step: "operator-grant", tx: S["operator-grant"].tx, operator: VAULT, until: S["operator-grant"].until },
    { step: "vault-deposit", tx: S["vault-deposit"].tx, amount: "600 cUSDC (encrypted)" },
    { step: "vault-balance-decrypt", decrypted: S["vault-balance-decrypt"].decrypted, human: `${usd(S["vault-balance-decrypt"].decrypted)} cUSDC` },
    { step: "payroll", tx: S.payroll.tx, runId: S.payroll.runId, recipients: S.payroll.recipients, amounts: "100 + 150 cUSDC (encrypted)" },
    {
      step: "payroll-verify",
      bDecrypted: `${usd(S["payroll-verify"].bDecrypted)} cUSDC (25 send + 100 payroll)`,
      cDecrypted: `${usd(S["payroll-verify"].cDecrypted)} cUSDC`,
    },
    { step: "claim-create", tx: S["claim-create"].tx, claimId: S["claim-create"].claimId, boundTo: B.address, amount: "50 cUSDC (encrypted)" },
    {
      step: "claim-redeem",
      tx: S["claim-redeem"].tx,
      claimant: B.address,
      bDecryptedAfter: `${usd(S["claim-redeem"].bDecryptedAfter)} cUSDC (125 + 50 claim)`,
    },
    { step: "proof-create", tx: S["proof-create"].tx, proofId: S["proof-create"].proofId, threshold: "300 cUSDC", vaultBalance: `${usd(S["proof-create"].vaultBalance)} cUSDC` },
    { step: "proof-reveal", tx: S["proof-reveal"].tx, outcome: S["proof-reveal"].outcome ? "YES" : "NO", revealedOnChain: true, outcomeOnChain: S["proof-reveal"].outcome },
    { step: "unshield", tx: S.unshield.tx, unwrapTx: S.unshield.unwrapTx, amount: "10 cUSDC -> 10 USDC public" },
  ],
};
record.status = `LatticePayments deployed and live end-to-end run completed on BSC testnet ${date}. All tx hashes below are real chain-97 transactions.`;
fs.writeFileSync(RECORD, JSON.stringify(record, null, 2) + "\n");
console.log(`\nrecord written: ${path.relative(ROOT, RECORD)}`);
process.exit(0); // the SDK keeps sockets open
