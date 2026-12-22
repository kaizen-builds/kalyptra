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

import { BATCHER_ABI } from "../src/lib/venus.ts";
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
  void it("names a contract error with a plain-language hint", () => {
    const data = encodeErrorResult({ abi: BATCHER_ABI, errorName: "BatchEmpty", args: [3n] });
    const revert = new ContractFunctionRevertedError({ abi: BATCHER_ABI, data, functionName: "dispatchBatch" });
    const err = new ContractFunctionExecutionError(revert, { abi: BATCHER_ABI, functionName: "dispatchBatch", args: [] });
    assert.equal(describeError(err), "The contract rejected this (BatchEmpty): nobody has deposited yet.");
  });

  void it("recognises a wallet rejection", () => {
    const err = new UserRejectedRequestError(new Error("User denied"));
    assert.equal(describeError(err), "You rejected the request in your wallet.");
  });

  void it("closing the QR window is not called a rejection, and a real one still is", () => {
    const closed = new UserRejectedRequestError(new Error("Connection request reset. Please try again."));
    assert.equal(describeError(closed), "You closed the window before a wallet connected.");
    assert.equal(describeError(new UserRejectedRequestError(new Error("User rejected."))), "You rejected the request in your wallet.");
  });

  void it("falls back to the message for non-viem errors", () => {
    assert.equal(describeError(new Error("relayer unavailable")), "relayer unavailable");
    assert.equal(describeError("plain"), "plain");
  });
});

void describe("describeError, revert data inside the wallet's message", () => {
  const hex = encodeErrorResult({ abi: BATCHER_ABI, errorName: "BatchTooYoung", args: [3n, 1_800_000_000n] });
  void it("names the error when the wallet only gives the hex in its text", () => {
    assert.match(describeError(new Error(`Execution reverted with reason: ${hex}.`)), /\(BatchTooYoung\): it is still waiting for others/);
  });
  void it("names it from a ContractFunctionRevertedError whose reason is raw hex", () => {
    const err = new ContractFunctionRevertedError({ abi: [], functionName: "dispatchBatch", message: `Execution reverted with reason: ${hex}.` });
    assert.match(describeError(err), /\(BatchTooYoung\)/);
  });
});

void describe("ERROR_ABI", () => {
  void it("holds exactly the custom errors the app's ABI names", () => {
    const sig = (x: { name: string; inputs: readonly { type: string }[] }) => `${x.name}(${x.inputs.map((i) => i.type).join(",")})`;
    const want = new Set(BATCHER_ABI.filter((x) => x.type === "error").map(sig));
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

void describe("library errors are never shown raw", () => {
  const raw = (name: string, message: string, extra = {}) => Object.assign(new Error(message), { name, ...extra });
  const cases: [Error, RegExp][] = [
    [raw("ProviderNotFoundError", "Provider not found.\n\nVersion: @wagmi/core@3.1.0"), /No wallet was found/],
    [raw("Error", "Connection request reset. Please try again."), /closed the window before a wallet/],
    [raw("Error", "MetaMask Tx Signature: User denied transaction signature.", { code: 4001 }), /You rejected/],
    [raw("ResourceUnavailableRpcError", "Request of type 'wallet_requestPermissions' already pending"), /already has a request open/],
    [raw("Error", "insufficient funds for gas * price + value"), /test BNB/],
    [raw("HttpRequestError", "HTTP request failed.\n\nURL: https://x\nVersion: viem@2.40.0"), /network did not answer/],
    [raw("Error", "The current chain of the wallet (id: 1) does not match the target chain for the transaction (id: 97)"), /another network/],
  ];
  void it("names the problem and what to do", () => {
    for (const [e, re] of cases) assert.match(describeError(e), re, e.message);
  });
  void it("drops versions, links and dumps from anything it does not know", () => {
    const t = describeError(raw("X", "Something odd. Version: viem@2.40.0\nRequest Arguments:\n  from: 0xabc"));
    assert.equal(t, "Something odd.");
  });
  void it("keeps the hash in our own message about a sent transaction", () => {
    const m = `Transaction ${HASH} was sent but not confirmed within 2 minutes. Check it on BscScan before trying again: it may still go through.`;
    assert.equal(describeError(new Error(m)), m);
  });
});
