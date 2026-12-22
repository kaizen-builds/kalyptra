// Plain links such as /app/vault/aphrodite, for people who type or share a
// path. The app routes on the hash, so a path is turned into one before the
// first render. vercel.json sends /vaults, /vault/<name> and friends here.
const PAGES = ["dashboard", "vaults", "portfolio", "evidence"];

/** The hash a path stands for, or null when it names no page. */
export function pathToHash(pathname: string): string | null {
  const p = pathname.toLowerCase().replace(/^\/app(?=\/|$)/, "").replace(/\/+$/, "");
  const page = p.slice(1);
  if (PAGES.includes(page)) return `#/${page}`;
  const v = /^\/vaults?\/([a-z]+)$/.exec(p);
  return v ? `#/vault/${v[1]}` : null;
}

/** The address to show instead, or null to leave it alone. A hash always wins. */
export function canonicalUrl(loc: { pathname: string; search: string; hash: string }, base = "/app/"): string | null {
  if (loc.pathname === base || loc.pathname === "/") return null;
  return `${base}${loc.search}${loc.hash || pathToHash(loc.pathname) || ""}`;
}
