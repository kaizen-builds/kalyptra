#!/usr/bin/env node
// Asks the live BSC testnet deployment two questions, with no keys and no gas:
//
//   1. ACL matrix: for every encrypted amount from the 18 Dec run, which
//      addresses does Zama's ACL contract allow to decrypt it? A random
//      stranger wallet is included.
//   2. Refusals: what happens when someone replays a real transaction, acts
//      for someone else, or asks Zama's network to decrypt an amount that is
//      not theirs? Each attempt is an eth_call or a relayer request, so nothing
//      is sent and nothing is spent.
//
//   cd app && npm install && node scripts/probe.mjs
//   (behind an HTTPS proxy: NODE_USE_ENV_PROXY=1 node scripts/probe.mjs)
//
// Writes evidence/probe.json. Source of every address and hash:
// contracts/deployments/bsc-testnet.json.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  decodeErrorResult,
  http,
  parseAbi,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "contracts/deployments/bsc-testnet.json"), "utf8"));
const RPC = process.env.RPC_BSC_TESTNET ?? "https://bsc-testnet.bnbchain.org";
const pc = createPublicClient({ chain: bscTestnet, transport: http(RPC) });

const VAULT = D.contracts.latticeVault;
const CUSDC = D.contracts.cUSDCMock;
const ACL = D.zamaProtocol.acl;
const W = D.liveRun.wallets;
const step = (n) => D.liveRun.steps.find((s) => s.step === n);

// Every custom error the vault can raise, so reverts decode to their names.
const VAULT_ERRORS = parseAbi([
  "error VaultLocked(uint64 until)",
  "error EmptyBatch()",
  "error BatchTooLarge(uint256 count)",
  "error LengthMismatch()",
  "error PayrollRunAlreadyUsed(bytes32 runId)",
  "error ClaimNotFound(bytes32 claimId)",
  "error ClaimAlreadySettled(bytes32 claimId)",
  "error ClaimExpired(bytes32 claimId)",
  "error ClaimBoundToOther(address boundTo)",
  "error BadClaimSignature()",
  "error NotClaimFunder()",
  "error ClaimNotExpired(bytes32 claimId)",
  "error ClaimAlreadyExists(bytes32 claimId)",
  "error ExpiryInPast()",
  "error ExpiryTooFar()",
  "error BadProofLock()",
  "error ProofNotFound(uint256 proofId)",
  "error ProofAlreadyRevealed(uint256 proofId)",
  "error ZeroAddress()",
  // Zama InputVerifier: an encrypted input is bound to the wallet that made it.
  "error InvalidSigner(address signerRecovered)",
]);
const ACL_ABI = parseAbi([
  "function isAllowed(bytes32 handle, address account) view returns (bool)",
  "function isAllowedForDecryption(bytes32 handle) view returns (bool)",
]);
const READ_ABI = parseAbi([
  "function vaultBalanceOf(address) view returns (bytes32)",
  "function confidentialBalanceOf(address) view returns (bytes32)",
  "function getProof(uint256) view returns (address holder, uint64 threshold, uint64 createdAt, uint64 expiresAt, bytes32 result, bool revealed, bool outcome)",
  "function refundClaim(bytes32 claimId)",
  "function createProof(uint64 threshold, uint64 lockSeconds) returns (uint256)",
  "function claim(bytes32 secret, bytes signature)",
]);
const XFER = "0x67500e8d0ed826d2194f514dd0d8124f35648ab6e3fb5e6ed867134cffe661e9"; // ConfidentialTransfer(from,to,amount) all indexed

const strangerKey = generatePrivateKey();
const stranger = privateKeyToAccount(strangerKey).address;
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;

// ------------------------------------------------------------ the handles

const handles = [];
async function fromTransfers(stepName, label) {
  const r = await pc.getTransactionReceipt({ hash: step(stepName).tx });
  const logs = r.logs.filter((l) => l.address.toLowerCase() === CUSDC.toLowerCase() && l.topics[0] === XFER);
  return logs.map((l) => ({
    from: "0x" + l.topics[1].slice(26),
    to: "0x" + l.topics[2].slice(26),
    handle: l.topics[3],
  }));
}
{
  const [send] = await fromTransfers("private-send");
  handles.push({ what: "Private send, 25 (employer to B)", handle: send.handle });
  const pay = (await fromTransfers("payroll")).filter((t) => t.from.toLowerCase() === VAULT.toLowerCase());
  for (const t of pay) {
    const who = t.to.toLowerCase() === W.employeeB.toLowerCase() ? "B" : "C";
    handles.push({ what: `Payroll line to ${who} (as moved)`, handle: t.handle });
  }
  const [claimOut] = (await fromTransfers("claim-redeem")).filter((t) => t.from.toLowerCase() === VAULT.toLowerCase());
  handles.push({ what: "Claim link, 50, paid to B", handle: claimOut.handle });
  const proof = await pc.readContract({ address: VAULT, abi: READ_ABI, functionName: "getProof", args: [BigInt(step("proof-create").proofId)] });
  handles.push({ what: "Proof #0 answer (yes/no)", handle: proof[4] });
  handles.push({
    what: "Employer's vault balance now",
    handle: await pc.readContract({ address: VAULT, abi: READ_ABI, functionName: "vaultBalanceOf", args: [W.employer] }),
  });
  for (const [name, addr] of [["employer", W.employer], ["B", W.employeeB], ["C", W.employeeC]]) {
    handles.push({
      what: `Private balance of ${name} now`,
      handle: await pc.readContract({ address: CUSDC, abi: READ_ABI, functionName: "confidentialBalanceOf", args: [addr] }),
    });
  }
}

const parties = [
  ["Employer", W.employer],
  ["Employee B", W.employeeB],
  ["Employee C", W.employeeC],
  ["Stranger (new random wallet)", stranger],
  ["LatticePayments", VAULT],
  ["cUSDC token", CUSDC],
];

const matrix = [];
for (const h of handles) {
  const row = { what: h.what, handle: h.handle, allowed: {}, publicDecrypt: false };
  for (const [name, addr] of parties) {
    row.allowed[name] = await pc.readContract({ address: ACL, abi: ACL_ABI, functionName: "isAllowed", args: [h.handle, addr] });
  }
  row.publicDecrypt = await pc.readContract({ address: ACL, abi: ACL_ABI, functionName: "isAllowedForDecryption", args: [h.handle] });
  matrix.push(row);
  console.log(
    `${h.what.padEnd(34)} ` +
      parties.map(([n]) => `${n.split(" ")[0]}:${row.allowed[n] ? "Y" : "-"}`).join(" ") +
      ` public:${row.publicDecrypt ? "Y" : "-"}`,
  );
}

// ------------------------------------------------------------ the refusals

function revertName(e) {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r?.data?.errorName) return r.data.errorName;
    const raw = e.walk((x) => typeof x?.data === "string" && x.data.startsWith("0x"));
    if (raw?.data) {
      try {
        return decodeErrorResult({ abi: VAULT_ERRORS, data: raw.data }).errorName;
      } catch {
        return `revert ${raw.data.slice(0, 10)}`;
      }
    }
  }
  return (e?.shortMessage || e?.message || String(e)).split("\n")[0].slice(0, 140);
}

/** Replay a real transaction's exact calldata from `from`, as an eth_call. */
async function replay(stepName, from) {
  const tx = await pc.getTransaction({ hash: step(stepName).tx });
  try {
    await pc.call({ to: tx.to, data: tx.input, account: from });
    return "ACCEPTED";
  } catch (e) {
    return revertName(e);
  }
}
async function simulate(fn, args, from) {
  try {
    await pc.simulateContract({ address: VAULT, abi: [...READ_ABI, ...VAULT_ERRORS], functionName: fn, args, account: from });
    return "ACCEPTED";
  } catch (e) {
    return revertName(e);
  }
}

const refusals = [];
async function attempt(kind, what, expect, run) {
  const got = await run();
  const ok = got === expect || (expect === "*refused*" && !got.startsWith("ACCEPTED"));
  refusals.push({ kind, what, expect, got, ok });
  console.log(`${ok ? "ok  " : "FAIL"}  [${kind}] ${what}: ${got}`);
}

const claimId = step("claim-create").claimId;
await attempt("Replay", "Employer re-sends the same payroll run", "PayrollRunAlreadyUsed", () => replay("payroll", W.employer));
await attempt("Replay", "B re-sends the same claim", "ClaimAlreadySettled", () => replay("claim-redeem", W.employeeB));
await attempt("Replay", "Employer re-sends the proof reveal", "ProofAlreadyRevealed", () => replay("proof-reveal", W.employer));
await attempt("Unauthorised", "Stranger re-sends the employer's payroll run", "InvalidSigner", () => replay("payroll", stranger));
await attempt("Unauthorised", "Stranger re-sends the employer's encrypted deposit", "InvalidSigner", () => replay("vault-deposit", stranger));
await attempt("Unauthorised", "Stranger re-sends B's claim", "*refused*", () => replay("claim-redeem", stranger));
await attempt("Unauthorised", "Stranger tries to take back the employer's claim link", "NotClaimFunder", () =>
  simulate("refundClaim", [claimId], stranger),
);
await attempt("Unauthorised", "Stranger claims with a made-up secret", "ClaimNotFound", () =>
  simulate("claim", ["0x" + "ab".repeat(32), "0x"], stranger),
);
await attempt("Out of bounds", "A proof that locks for 1 second (minimum is 60)", "BadProofLock", () =>
  simulate("createProof", [1n, 1n], stranger),
);

// Stranger asks Zama's network to decrypt B's payroll line.
{
  const target = handles.find((h) => h.what === "Payroll line to B (as moved)");
  const account = privateKeyToAccount(strangerKey);
  const wc = createWalletClient({ account, chain: bscTestnet, transport: http(RPC) });
  const chain = { ...fheBscTestnet, network: RPC };
  const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient: pc, walletClient: wc, relayers: { [chain.id]: node() } }));
  await attempt("Stranger decrypt", "Stranger asks Zama's KMS to decrypt B's payroll line", "*refused*", async () => {
    try {
      await sdk.permits.grantPermit([VAULT]);
      const out = await sdk.decryption.decryptValues([{ encryptedValue: target.handle, contractAddress: VAULT }]);
      return `ACCEPTED (${typeof out[target.handle]})`;
    } catch (e) {
      return (e?.shortMessage || e?.message || String(e)).split("\n")[0].slice(0, 160);
    }
  });
}

const out = {
  ranAt: new Date().toISOString(),
  rpc: RPC,
  vault: VAULT,
  acl: ACL,
  stranger,
  parties: parties.map(([name, address]) => ({ name, address })),
  matrix,
  refusals,
};
fs.writeFileSync(path.join(ROOT, "evidence/probe.json"), JSON.stringify(out, null, 1) + "\n");
const bad = refusals.filter((r) => !r.ok).length;
console.log(`\n${refusals.length - bad} of ${refusals.length} attempts refused as expected. Stranger ${short(stranger)} is in the ACL for ${matrix.filter((m) => m.allowed["Stranger (new random wallet)"]).length} of ${matrix.length} amounts.`);
process.exit(bad ? 1 : 0);
