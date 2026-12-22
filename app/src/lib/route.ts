// Three pages, routed on the hash. Typed paths such as /app/position become a
// hash before the first render, and unknown ones open the vault.
export type Tab = "vault" | "position" | "proof";
const TABS: Tab[] = ["vault", "position", "proof"];

/** The page a hash names. Nothing, or something unknown, is the vault. */
export function tabFromHash(hash: string): Tab {
  const name = /^#\/([a-z]+)/.exec(hash)?.[1];
  return TABS.find((t) => t === name) ?? "vault";
}

/** The hash a path stands for, or null when it names no page. */
export function pathToHash(pathname: string): string | null {
  const page = pathname.toLowerCase().replace(/^\/app(?=\/|$)/, "").replace(/^\/|\/+$/g, "");
  return TABS.includes(page as Tab) ? `#/${page}` : null;
}

/** The address to show instead, or null to leave it alone. A hash always wins. */
export function canonicalUrl(loc: { pathname: string; search: string; hash: string }, base = "/app/"): string | null {
  if (loc.pathname === base || loc.pathname === "/") return null;
  const params = new URLSearchParams(loc.search);
  const from = params.get("from");
  params.delete("from");
  const page = pathToHash(loc.pathname) ?? "";
  const shared = page === "#/position" && from && /^0x[0-9a-fA-F]{40}$/.test(from) ? `?from=${from}` : "";
  const q = params.toString();
  return `${base}${q ? `?${q}` : ""}${loc.hash || page + shared}`;
}

/** Whose shared position a link opens: #/position?from=0x… */
export function holderFromHash(hash: string): string | null {
  return /^#\/position\?from=(0x[0-9a-fA-F]{40})$/.exec(hash)?.[1] ?? null;
}
export const shareLink = (loc: { origin: string }, holder: string) => `${loc.origin}/app/position?from=${holder}`;

/** This page for a wallet's own browser: no sample mode, no preview token, and
 *  the page as a path, because wallet links can drop everything after a #. */
export function liveUrl(loc: { origin: string; hash: string }): string {
  const from = holderFromHash(loc.hash);
  return `${loc.origin}/app/${tabFromHash(loc.hash)}${from ? `?from=${from}` : ""}`;
}

/** Links that open a page inside a wallet app's own browser. */
export function walletBrowserLinks(url: string): { name: string; href: string }[] {
  return [
    { name: "MetaMask", href: `https://metamask.app.link/dapp/${url.replace(/^https?:\/\//, "")}` },
    // coin_id 20000714 is BNB Smart Chain in Trust Wallet.
    { name: "Trust Wallet", href: `https://link.trustwallet.com/open_url?coin_id=20000714&url=${encodeURIComponent(url)}` },
  ];
}
