import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  ContractFunctionExecutionError,
  ContractFunctionRevertedError,
  UserRejectedRequestError,
  encodeErrorResult,
  type Hash,
} from "viem";

import { GATE_ABI, VAULT_ABI } from "../src/lib/abi.ts";
import { ERROR_ABI, confirmTx, describeError, isNoDelegation, retryWhile } from "../src/lib/tx.ts";

const HASH = `0x${"ab".repeat(32)}` as Hash;
const client = (result: () => Promise<{ status: "success" | "reverted" }>) => ({
  waitForTransactionReceipt: result,
});

void describe("confirmTx", () => {
  void it("returns the receipt when the transaction succeeded", async () => {
    const r = await confirmTx(client(async () => ({ status: "success" })), HASH);
    assert.equal(r.status, "success");
  });

  void it("throws when the transaction reverted, instead of reporting success", async () => {
    await assert.rejects(confirmTx(client(async () => ({ status: "reverted" })), HASH), /failed on-chain/);
  });

  void it("throws when there is no client to confirm with, instead of skipping the wait", async () => {
    await assert.rejects(confirmTx(undefined, HASH), /no network connection/);
  });

  void it("reports a timeout as an unknown outcome, not a failure", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "WaitForTransactionReceiptTimeoutError" });
    await assert.rejects(
      confirmTx(client(async () => Promise.reject(timeout)), HASH),
      /not confirmed within 2 minutes.*may still go through/,
    );
  });

  void it("passes other errors through unchanged", async () => {
    await assert.rejects(confirmTx(client(async () => Promise.reject(new Error("rpc down"))), HASH), /rpc down/);
  });
});

void describe("describeError", () => {
  void it("names a vault custom error with a plain-language hint", () => {
    const data = encodeErrorResult({ abi: VAULT_ABI, errorName: "ClaimExpired", args: [HASH] });
    const revert = new ContractFunctionRevertedError({ abi: VAULT_ABI, data, functionName: "claim" });
    const err = new ContractFunctionExecutionError(revert, { abi: VAULT_ABI, functionName: "claim", args: [HASH, "0x"] });
    assert.equal(describeError(err), "The contract rejected this (ClaimExpired): this link has expired.");
  });

  void it("recognises a wallet rejection", () => {
    const err = new UserRejectedRequestError(new Error("User denied"));
    assert.equal(describeError(err), "You rejected the request in your wallet.");
  });

  void it("falls back to the message for non-viem errors", () => {
    assert.equal(describeError(new Error("relayer unavailable")), "relayer unavailable");
    assert.equal(describeError("plain"), "plain");
  });
});

void describe("VAULT_ABI errors", () => {
  void it("lists exactly the custom errors declared in LatticePayments.sol, with the same parameters", () => {
    const sol = readFileSync(new URL("../../contracts/contracts/LatticePayments.sol", import.meta.url), "utf8");
    const norm = (s: string) => s.replace(/\s+/g, " ").trim();
    const fromSol = [...sol.matchAll(/^\s*error\s+(\w+)\(([^)]*)\);/gm)]
      .map((m) => norm(`${m[1]}(${m[2]})`))
      .sort();
    const fromAbi = VAULT_ABI.filter((x) => x.type === "error")
      .map((x) => norm(`${x.name}(${x.inputs.map((i) => `${i.type} ${i.name}`).join(", ")})`))
      .sort();
    assert.equal(fromSol.length, 19);
    assert.deepEqual(fromAbi, fromSol);
  });
});

void describe("describeError, revert data inside the wallet's message", () => {
  void it("names NotEligible when the wallet only gives the hex in its text", () => {
    const msg =
      "Execution reverted with reason: 0x6fc842cf0000000000000000000000000000000000000000000000000000000000000001000000000000000000000000f0e2ebe14b7e8f8b74c6f5a982d647ba6fd072ae.";
    assert.match(describeError(new Error(msg)), /NotEligible\): this vault is for approved wallets only/);
  });
  void it("names Locked from a ContractFunctionRevertedError whose reason is raw hex", () => {
    const err = new ContractFunctionRevertedError({
      abi: [],
      functionName: "exit",
      message: "Execution reverted with reason: 0xeada2658000000000000000000000000000000000000000000000000000000006b29d7ec.",
    });
    assert.match(describeError(err), /\(Locked\): your lock has not ended/);
  });
});

void describe("ERROR_ABI", () => {
  void it("holds exactly the custom errors of both contracts' ABIs", () => {
    const sig = (x: { name: string; inputs: readonly { type: string }[] }) => `${x.name}(${x.inputs.map((i) => i.type).join(",")})`;
    const want = new Set([...GATE_ABI, ...VAULT_ABI].filter((x) => x.type === "error").map(sig));
    const have = new Set(ERROR_ABI.map(sig));
    assert.deepEqual([...have].sort(), [...want].sort());
  });
});

void describe("retryWhile", () => {
  const lagging = Object.assign(new Error("No active delegation found for delegate 0x1 on contract 0x2."), { name: "DelegationNotFoundError" });

  void it("tries again while a lagging node says there is no delegation", async () => {
    let n = 0;
    const got = await retryWhile(async () => { if (++n < 3) throw lagging; return "read"; }, isNoDelegation, { waitMs: 1 });
    assert.equal(got, "read");
    assert.equal(n, 3);
  });

  void it("gives up after the last try and keeps the refusal", async () => {
    let n = 0;
    await assert.rejects(retryWhile(async () => { n++; throw lagging; }, isNoDelegation, { tries: 3, waitMs: 1 }), /No active delegation/);
    assert.equal(n, 3);
  });

  void it("never retries anything else, such as a rejected signature", async () => {
    let n = 0;
    await assert.rejects(retryWhile(async () => { n++; throw new Error("User rejected the request."); }, isNoDelegation, { waitMs: 1 }), /rejected/);
    assert.equal(n, 1);
  });
});
