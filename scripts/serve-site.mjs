// Serves site-dist/ the way vercel.json says production will: redirects,
// rewrites and the 404 page. For local checks only. Usage:
//   bash scripts/build-site.sh && node scripts/serve-site.mjs [port]
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const site = join(root, "site-dist");
const cfg = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".wasm": "application/wasm", ".json": "application/json", ".mp4": "video/mp4" };
const rules = cfg.redirects.filter((r) => !r.has).map((r) => ({ ...r, re: new RegExp(`^${r.source.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`) }));
const file = (p) => {
  const f = normalize(join(site, p));
  if (!f.startsWith(site) || !existsSync(f)) return null;
  if (!statSync(f).isDirectory()) return f;
  return existsSync(join(f, "index.html")) ? join(f, "index.html") : null;
};
createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  for (const r of rules) {
    const m = r.re.exec(url.pathname);
    if (!m) continue;
    const [path, hash] = r.destination.replace(/:(\w+)/g, (_, k) => m.groups[k]).split("#");
    const to = new URL(path, "http://x");
    for (const [k, v] of url.searchParams) to.searchParams.set(k, v);
    res.writeHead(307, { location: to.pathname + to.search + (hash === undefined ? "" : `#${hash}`) });
    return res.end();
  }
  const rewrite = cfg.rewrites.find((r) => new RegExp(`^${r.source}$`).test(url.pathname));
  const hit = file(decodeURIComponent(url.pathname)) ?? (rewrite && file(rewrite.destination));
  const f = hit ?? join(site, "404.html");
  res.writeHead(hit ? 200 : 404, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" });
  createReadStream(f).pipe(res);
}).listen(Number(process.argv[2] ?? 4180), "127.0.0.1");
