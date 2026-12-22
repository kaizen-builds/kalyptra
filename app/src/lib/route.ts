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
  return `${base}${loc.search}${loc.hash || pathToHash(loc.pathname) || ""}`;
}

/** Whose shared position a link opens: #/position?from=0x… */
export function holderFromHash(hash: string): string | null {
  return /^#\/position\?from=(0x[0-9a-fA-F]{40})$/.exec(hash)?.[1] ?? null;
}
export const shareLink = (loc: { origin: string; pathname: string }, holder: string) => `${loc.origin}${loc.pathname}#/position?from=${holder}`;
