// Receipts for this wallet's own testnet transactions, kept in this browser.
// Public BSC testnet RPCs often refuse event reads, so the app records what
// it sent. Only public facts are stored: vault, action, transaction hash and
// time. Never an amount.

export type Receipt = { tx: string; vaultId: number; what: "Deposit" | "Exit"; at: number };

type Store = Pick<Storage, "getItem" | "setItem">;

const key = (account: string) => `kal.receipts.${account.toLowerCase()}`;

export function readReceipts(store: Store | undefined, account: string): Receipt[] {
  try {
    const raw = JSON.parse(store?.getItem(key(account)) ?? "[]");
    return Array.isArray(raw) ? raw.filter((r) => typeof r?.tx === "string" && /^0x[0-9a-f]{64}$/i.test(r.tx)) : [];
  } catch {
    return [];
  }
}

export function addReceipt(store: Store | undefined, account: string, r: Receipt): Receipt[] {
  const all = [r, ...readReceipts(store, account).filter((x) => x.tx !== r.tx)].slice(0, 50);
  try {
    store?.setItem(key(account), JSON.stringify(all));
  } catch {
    /* storage full or blocked: the BscScan link still works */
  }
  return all;
}

/** Merge on-chain events with local receipts, one row per transaction, newest first. */
export function mergeActivity<T extends { tx: string }>(events: T[], local: Receipt[]): (T | Receipt)[] {
  const seen = new Set(events.map((e) => e.tx.toLowerCase()));
  return [...events, ...local.filter((r) => !seen.has(r.tx.toLowerCase()))];
}
