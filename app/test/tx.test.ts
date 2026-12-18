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

import { VAULT_ABI } from "../src/lib/abi.ts";
import { confirmTx, describeError } from "../src/lib/tx.ts";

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
  void it("lists exactly the custom errors declared in KalyptraVault.sol, with the same parameters", () => {
    const sol = readFileSync(new URL("../../contracts/contracts/KalyptraVault.sol", import.meta.url), "utf8");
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
