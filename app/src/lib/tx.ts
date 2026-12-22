// Transaction confirmation and error messages for Lattice's own contract
// calls (USDCMock mint and every payments contract write). The Zama SDK hooks
// (shield, unshield, confidential transfer, operator grant) already check
// receipts themselves and throw TransactionRevertedError.

import {
  BaseError,
  ContractFunctionRevertedError,
  UserRejectedRequestError,
  decodeErrorResult,
  parseAbi,
  type Hash,
} from "viem";

import { unlockLabel } from "./time.ts";

/** Custom errors of both contracts. app/test/tx.test.ts checks this list equals abi.ts. */
export const ERROR_ABI = parseAbi([
  "error ZeroAddress()",
  "error VaultLocked(uint64 lockedUntil)",
  "error EmptyBatch()",
  "error BatchTooLarge(uint256 size)",
  "error LengthMismatch()",
  "error PayrollRunAlreadyUsed(bytes32 runId)",
  "error ClaimAlreadyExists(bytes32 claimId)",
  "error ClaimNotFound(bytes32 claimId)",
  "error ClaimAlreadySettled(bytes32 claimId)",
  "error ClaimExpired(bytes32 claimId)",
  "error ClaimNotExpired(bytes32 claimId)",
  "error ClaimBoundToOther(address boundTo)",
  "error BadClaimSignature()",
  "error NotClaimFunder()",
  "error ExpiryInPast()",
  "error ExpiryTooFar()",
  "error BadProofLock()",
  "error ProofNotFound(uint256 proofId)",
  "error ProofAlreadyRevealed(uint256 proofId)",
  "error UnknownVault(uint256 vaultId)",
  "error NotCurator()",
  "error BadTerms()",
  "error VaultPaused(uint256 vaultId)",
  "error NotEligible(uint256 vaultId, address account)",
  "error Locked(uint64 until)",
  "error NoPosition()",
]);

/**
 * Some wallets put the revert data inside the message text ("reverted with
 * reason: 0x6fc842cf…") instead of the error's data field. Find it and name it.
 */
function errorNameIn(text: string | undefined): string | null {
  for (const hex of text?.match(/0x[0-9a-fA-F]{8,}/g) ?? []) {
    try {
      return decodeErrorResult({ abi: ERROR_ABI, data: hex as `0x${string}` }).errorName;
    } catch {
      /* not a known error: keep looking */
    }
  }
  return null;
}

function rejected(name: string): string {
  const hint = VAULT_ERROR_HINTS[name];
  return `The contract rejected this (${name})${hint ? `: ${hint}` : ""}.`;
}

/** How long to wait for a receipt before reporting "outcome unknown". */
export const RECEIPT_TIMEOUT_MS = 120_000;

interface ReceiptClient<R> {
  waitForTransactionReceipt(args: { hash: Hash; timeout?: number }): Promise<R>;
}

/**
 * Wait for `hash` to be mined and return its receipt only if it succeeded.
 * Throws a plain-language error if the transaction reverted, if there is no
 * client to confirm it with, or if the wait timed out (the outcome is then
 * unknown, not failed, so the message says to check the explorer first).
 */
export async function confirmTx<R extends { status: "success" | "reverted" }>(
  client: ReceiptClient<R> | undefined,
  hash: Hash,
): Promise<R> {
  if (!client) {
    throw new Error(
      `Transaction ${hash} was sent, but there is no network connection to confirm it. Check it on BscScan before trying again.`,
    );
  }
  let receipt: R;
  try {
    receipt = await client.waitForTransactionReceipt({ hash, timeout: RECEIPT_TIMEOUT_MS });
  } catch (e) {
    if (e instanceof Error && e.name === "WaitForTransactionReceiptTimeoutError") {
      throw new Error(
        `Transaction ${hash} was sent but not confirmed within 2 minutes. Check it on BscScan before trying again: it may still go through.`,
        { cause: e },
      );
    }
    throw e;
  }
  if (receipt.status !== "success") {
    throw new Error(`Transaction ${hash} failed on-chain (reverted). Nothing was changed.`);
  }
  return receipt;
}

/** Plain-language hints for the payments contract's custom errors. */
const VAULT_ERROR_HINTS: Record<string, string> = {
  // the Venus batches
  BatchTooYoung: "the batch is still open. Wait for the countdown to end",
  BatchEmpty: "nobody is in this batch yet",
  BatchUnexpectedState: "someone has already done this step. The page will catch up in a few seconds",
  MarketRefused: "Venus is not taking this batch right now. Try again later, or take your money back after one day",
  ZeroDeposits: "you have nothing in this batch",
  VaultLocked: "your vault is locked by an active proof-of-funds until it expires",
  EmptyBatch: "the payroll has no lines",
  BatchTooLarge: "a payroll run can pay at most 20 people",
  LengthMismatch: "the payroll data is inconsistent",
  PayrollRunAlreadyUsed: "this payroll run was already submitted",
  ClaimAlreadyExists: "a claim with this link already exists",
  ClaimNotFound: "no claim exists for this link",
  ClaimAlreadySettled: "this link was already redeemed or refunded",
  ClaimExpired: "this link has expired",
  ClaimNotExpired: "the claim can only be refunded after it expires",
  ClaimBoundToOther: "this link is locked to a different wallet",
  BadClaimSignature: "the link is incomplete or damaged",
  NotClaimFunder: "only the wallet that created the claim can refund it",
  ExpiryInPast: "the expiry must be in the future",
  ExpiryTooFar: "a claim can last at most 365 days",
  BadProofLock: "the lock must be between 1 minute and 30 days",
  ProofNotFound: "no proof exists with this id",
  ProofAlreadyRevealed: "this proof was already revealed",
  ZeroAddress: "an address is missing",
  // the vault contract
  NotEligible: "this vault is for approved wallets only, and yours is not on the list",
  VaultPaused: "the curator has paused new deposits. Exits stay open",
  Locked: "your lock has not ended yet. Exit after the lock is never blocked",
  NoPosition: "you have no position in this vault",
  NotCurator: "only the curator can do that",
  UnknownVault: "there is no vault with this number",
  BadTerms: "the vault terms are outside the contract bounds",
};

/** Library wording turned into a sentence that says what to do. First match wins. */
const PLAIN: [RegExp, string][] = [
  [/provider ?not ?found|connector ?not ?found/i, "No wallet was found in this browser."],
  [/user (rejected|denied|cancell?ed)|rejected the request|request rejected/i, "You rejected the request in your wallet."],
  [/connection request reset|modal closed|proposal expired|user closed/i, "The wallet window was closed before it connected."],
  [/already pending|request already|resource unavailable/i, "Your wallet already has a request open. Open your wallet and answer it first."],
  [/insufficient funds|exceeds the balance|gas required exceeds/i, "Your wallet needs a little test BNB for the network fee."],
  [/does not match the target chain|chain mismatch|chain not configured|unrecognized chain/i, "Your wallet is on another network. Switch to BNB Chain testnet, then try again."],
  [/failed to fetch|http request failed|timed? ?out|took too long|rate limit|too many requests|\b429\b|requested resource not available|network ?error/i, "The network did not answer. Wait a moment, then try again."],
  [/nonce/i, "Your wallet has another transaction waiting. Let it finish, then try again."],
];
const plain = (text: string): string | null => PLAIN.find(([re]) => re.test(text))?.[1] ?? null;
/** The first line only, without library versions, links or call dumps. */
const firstLine = (text: string) => text.split("\n")[0]!.replace(/\s*(Version|Details|Docs|Raw Call Arguments|Request Arguments):.*$/i, "").trim();

/** Turn a wallet, viem, contract or SDK error into one readable sentence. */
export function describeError(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) {
      return "You rejected the request in your wallet.";
    }
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName ?? errorNameIn(revert.reason);
      const until = name === "Locked" ? Number(revert.data?.args?.[0] ?? 0) : 0;
      if (name && until > 0) return `${rejected(name)} Unlocks ${unlockLabel(until)}.`;
      if (name) return rejected(name);
      if (revert.reason) return `The contract rejected this: ${revert.reason}`;
    }
    const found = errorNameIn(`${e.shortMessage} ${e.details ?? ""} ${e.message}`);
    if (found) return rejected(found);
    return plain(`${e.name} ${e.shortMessage} ${e.details ?? ""}`) ?? `Your wallet or the network refused this: ${firstLine(e.shortMessage)}`;
  }
  const msg = e instanceof Error ? e.message : String(e);
  const found = errorNameIn(msg);
  if (found) return rejected(found);
  // Lattice's own messages about a sent transaction are already plain.
  if (/^Transaction 0x/.test(msg)) return msg;
  if ((e as { code?: number } | null)?.code === 4001) return "You rejected the request in your wallet.";
  return plain(`${(e as Error | null)?.name ?? ""} ${msg}`) ?? firstLine(msg);
}

/** The SDK's pre-flight check found no shared access. Nothing was sent. */
export const isNoDelegation = (e: unknown) =>
  /no active delegation|DelegationNotFound/i.test(`${(e as Error)?.name ?? ""} ${(e as Error)?.message ?? e}`);

/**
 * The public RPC is several nodes, and some lag a few seconds behind. Right
 * after a grant, one can still answer "no active delegation". Try again a few
 * times on that answer only: it comes before anything is signed or sent.
 */
export async function retryWhile<T>(
  fn: () => Promise<T>,
  again: (e: unknown) => boolean,
  { tries = 4, waitMs = 3000 }: { tries?: number; waitMs?: number } = {},
): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries || !again(e)) throw e;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
}
