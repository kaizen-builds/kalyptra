// Who this wallet shared its position with, kept in this browser so there is a
// list to take back from. Only public facts are stored: addresses, never an
// amount. Whether someone can still read is always asked from Zama's contract.
type Store = Pick<Storage, "getItem" | "setItem">;
const key = (account: string) => `lat.shared.${account.toLowerCase()}`;
const ok = (a: unknown): a is string => typeof a === "string" && /^0x[0-9a-f]{40}$/i.test(a);

export function readShared(store: Store | undefined, account: string): string[] {
  try {
    const raw = JSON.parse(store?.getItem(key(account)) ?? "[]");
    return Array.isArray(raw) ? raw.filter(ok) : [];
  } catch {
    return [];
  }
}
function save(store: Store | undefined, account: string, list: string[]): string[] {
  try { store?.setItem(key(account), JSON.stringify(list)); } catch { /* storage blocked: the list lasts until a reload */ }
  return list;
}
export const addShared = (store: Store | undefined, account: string, who: string) =>
  save(store, account, [who, ...readShared(store, account).filter((a) => a.toLowerCase() !== who.toLowerCase())].slice(0, 20));
export const dropShared = (store: Store | undefined, account: string, who: string) =>
  save(store, account, readShared(store, account).filter((a) => a.toLowerCase() !== who.toLowerCase()));

/** "22 Dec 2026, 14:05 GMT+1" for an end time in seconds. */
export function whenTz(s: number): string {
  // Zama's contract also allows access with no end, stored as a number no calendar reaches.
  if (!(s * 1000 < 8.64e15)) return "no end date";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short",
  }).format(new Date(s * 1000));
}
