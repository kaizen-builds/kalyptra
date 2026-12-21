// Expiring, revocable auditor access to a vault position, on BSC testnet.
//
// A holder delegates read access to their KalyptraYieldGate position to an
// auditor of their choice through Zama's ACL (delegateForUserDecryption), with
// an expiry. The auditor decrypts the position. The holder revokes. The
// auditor's next read is refused. The gate contract is not changed and the
// delegation gives no right to move funds.
//
//   HOLDER_KEY_FILE=/path/holder.key DELEGATE_KEY_FILE=/path/delegate.key \
//   node scripts/delegate-run.mjs
//
// Keys live outside the repo and are never printed. The public record is
// written to contracts/deployments/delegation-testnet.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RECORD = path.join(ROOT, "contracts/deployments/delegation-testnet.json");
const RPC = process.env.RPC_BSC_TESTNET ?? "https://bsc-testnet-rpc.publicnode.com";
const { HOLDER_KEY_FILE, DELEGATE_KEY_FILE } = process.env;
if (!HOLDER_KEY_FILE || !DELEGATE_KEY_FILE) throw new Error("set HOLDER_KEY_FILE and DELEGATE_KEY_FILE");
const GATE = JSON.parse(fs.readFileSync(path.join(ROOT, "contracts/deployments/yield-gate.json"), "utf8")).gate;
const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const VAULT = 0n; // Hestia
const GATE_ABI = parseAbi(["function positionOf(uint256 vaultId, address account) view returns (bytes32)"]);

const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
function wallet(file) {
  const key = fs.readFileSync(file, "utf8").trim();
  const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
  const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
  const chain = { ...fheBscTestnet, network: RPC };
  const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient, walletClient, relayers: { [chain.id]: node() } }));
  return { address: account.address, sdk, token: sdk.createWrappedToken(CUSDC) };
}
const HOLDER = wallet(HOLDER_KEY_FILE);
const AUDITOR = wallet(DELEGATE_KEY_FILE);
console.log(`holder  ${HOLDER.address}\nauditor ${AUDITOR.address}\ngate    ${GATE}`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const handle = await publicClient.readContract({ address: GATE, abi: GATE_ABI, functionName: "positionOf", args: [VAULT, HOLDER.address] });
const item = [{ encryptedValue: handle, contractAddress: GATE }];
async function auditorRead(opts) {
  try {
    const out = await AUDITOR.sdk.decryption.delegatedDecryptValues(item, HOLDER.address, opts);
    return { ok: true, value: String(out[handle]) };
  } catch (e) {
    return { ok: false, error: `${e?.name ?? "Error"}: ${String(e?.message ?? e).split("\n")[0].slice(0, 160)}` };
  }
}

const rec = { network: "BNB Smart Chain testnet (97)", date: new Date().toISOString().slice(0, 10), gate: GATE, vault: "Hestia (0)", holder: HOLDER.address, auditor: AUDITOR.address, steps: [] };
const log = (s) => { rec.steps.push(s); console.log(JSON.stringify(s)); };

log({ step: "before-grant", ...(await auditorRead({ waitForPropagation: false })) });

const expires = new Date(Date.now() + 2 * 3600_000);
const g = await HOLDER.sdk.delegations.delegateDecryption({ contractAddress: GATE, delegateAddress: AUDITOR.address, expirationDate: expires });
log({ step: "grant", tx: g.txHash ?? g.hash, expires: expires.toISOString() });

let r = { ok: false };
for (let t = 0; t < 6 && !r.ok; t++) { r = await auditorRead({ waitForPropagation: true }); if (!r.ok) await sleep(10_000); }
log({ step: "auditor-reads", ...r });

const v = await HOLDER.sdk.delegations.revokeDelegation({ contractAddress: GATE, delegateAddress: AUDITOR.address });
log({ step: "revoke", tx: v.txHash ?? v.hash });

let after = { ok: true };
for (let t = 0; t < 12 && after.ok; t++) { await sleep(10_000); after = await auditorRead({ waitForPropagation: false }); }
log({ step: "after-revoke", ...after });

fs.writeFileSync(RECORD, JSON.stringify(rec, null, 2) + "\n");
const pass = !rec.steps[0].ok && r.ok && !after.ok;
console.log(pass ? "PASS: refused before, read during, refused after revoke" : "FAIL");
process.exit(pass ? 0 : 1);
