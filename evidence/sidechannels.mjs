// Side-channel audit: walk Sample mode with distinctive amounts, then search
// every place a plaintext amount could leak from the page.
// Needs Playwright with Chromium (npm i -g playwright && npx playwright install chromium).
// Serve the site first: bash scripts/build-site.sh && (cd site-dist && python3 -m http.server 4180)
import pw from "playwright";
const { chromium } = pw;
const base = process.env.BASE || "http://localhost:4180";
const AMTS = ["4321.77", "4,321.77", "4321770000", "987.65", "987,65", "987650000"];
const b = await chromium.launch();
const ctx = await b.newContext();
const p = await ctx.newPage();
const reqs = [];
const consoleMsgs = [];
p.on("request", (r) => reqs.push({ url: r.url(), body: r.postData() || "" }));
p.on("console", (m) => consoleMsgs.push(m.text()));
const nav = (name) => p.locator("aside.side nav button", { hasText: name }).click();
await p.goto(base + "/app/?sample=1");
await p.waitForSelector("text=Sample · nothing on-chain");
await nav("Send");
await p.locator("input#s-send-amt, .amt input, input[inputmode=decimal]").first().fill("987.65").catch(() => {});
await nav("Prove");
await p.locator("#s-fund").fill("4321.77");
await p.getByRole("button", { name: "Move into vault" }).click();
await p.locator("#s-th").fill("987.65");
await p.getByRole("button", { name: "Create proof" }).click();
await p.getByRole("button", { name: "Reveal the answer" }).click();
await nav("Claim");
await p.locator("#s-claim").fill("987.65");
await p.getByRole("button", { name: "Create link" }).click();
await p.getByRole("button", { name: "Claim", exact: true }).click();
// Live mode too: no wallet, just make sure loading it adds nothing.
await p.locator("aside.side .foot button", { hasText: "Live" }).click();
await p.waitForTimeout(1500);

const store = await p.evaluate(async () => {
  const ls = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  const ss = Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k)]));
  const dbs = indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : [];
  return { ls, ss, dbs, url: location.href, title: document.title, cookie: document.cookie };
});
const hay = {
  url: store.url,
  title: store.title,
  cookie: store.cookie,
  localStorage: JSON.stringify(store.ls),
  sessionStorage: JSON.stringify(store.ss),
  console: consoleMsgs.join("\n"),
  requests: reqs.map((r) => r.url + " " + r.body).join("\n"),
};
let leaks = 0;
for (const [where, text] of Object.entries(hay)) {
  const hit = AMTS.filter((a) => text.includes(a));
  if (hit.length) leaks++;
  console.log(`${hit.length ? "LEAK" : "ok  "}  ${where}${hit.length ? " " + hit.join(",") : ""}`);
}
const hosts = [...new Set(reqs.map((r) => new URL(r.url).host))];
console.log("localStorage keys:", Object.keys(store.ls).join(", ") || "(none)");
console.log("sessionStorage keys:", Object.keys(store.ss).join(", ") || "(none)");
console.log("IndexedDB:", store.dbs.join(", ") || "(none)");
console.log("console messages:", consoleMsgs.length);
console.log("request hosts:", hosts.join(", "));
console.log("requests:", reqs.length);
console.log(leaks ? `${leaks} places leaked` : "0 places hold a plaintext amount");
await b.close();
