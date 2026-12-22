import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  BATCH_WAIT, SAMPLE_OTHER, SAMPLE_START, SAMPLE_APY_BPS, SAMPLE_U, rateBps, withRate,
  advance, batchTotal, join, leave, newSampleVenus, packVenus, unpackVenus, worth,
} from "../src/lib/sample.ts";
import { LOOP, parseLoop } from "../src/lib/loop.ts";
import { canonicalUrl, holderFromHash, liveUrl, pathToHash, shareLink, tabFromHash, walletBrowserLinks } from "../src/lib/route.ts";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const n = (v: bigint) => (Number(v) / 1e6).toLocaleString("en-US");
const T = 1_800_000_000;
const DAY = 86_400;

test("the sample starts with what the copy says", () => {
  assert.equal(SAMPLE_START, `${n(SAMPLE_U)} private U and nothing in the vault`);
  for (const f of ["landing/judge/index.html", "README.md"]) assert.ok(read(f).replace(/\s+/g, " ").includes(SAMPLE_START), f);
  assert.equal(newSampleVenus().held, 0n);
});

test("the sample: deposit, wait, send, claim, earn, withdraw", () => {
  let s = join(newSampleVenus(271), "deposit", 400_000_000n, T)!;
  assert.equal(s.u, 600_000_000n);
  assert.equal(advance(s, T + BATCH_WAIT - 1).batch!.stage, "open", "too early to close");
  let now = T + BATCH_WAIT;
  s = advance(s, now);
  assert.equal(s.batch!.stage, "closed");
  s = advance(s, now);
  assert.equal(batchTotal(s.batch!), 400_000_000n + SAMPLE_OTHER);
  s = advance(s, now);
  assert.equal(s.batch, null);
  assert.equal(worth(s, now), 400_000_000n);
  now += 365 * DAY;
  assert.equal(worth(s, now), 410_840_000n, "2.71% after a year");
  s = join(s, "redeem", worth(s, now), now)!;
  assert.equal(s.held, 0n);
  now += BATCH_WAIT;
  s = advance(advance(advance(s, now), now), now);
  assert.equal(s.u, 1_010_840_000n);
  assert.equal(s.batch, null);
});

test("the sample never moves more than you hold, and does one thing at a time", () => {
  const s = newSampleVenus();
  assert.equal(join(s, "deposit", SAMPLE_U + 1n, T), null);
  assert.equal(join(s, "redeem", 1n, T), null);
  assert.equal(join(s, "deposit", 0n, T), null);
  const in1 = join(s, "deposit", 5_000_000n, T)!;
  assert.equal(join(in1, "deposit", 5_000_000n, T), null);
  assert.deepEqual(leave(in1, T), s);
  const closed = advance(in1, T + BATCH_WAIT);
  assert.equal(leave(closed, T + BATCH_WAIT), closed, "too late to leave");
});

test("the sample follows Venus's rate until money is in, then holds it", () => {
  const s = withRate(newSampleVenus(), 256);
  assert.equal(rateBps(newSampleVenus()), SAMPLE_APY_BPS, "Venus not read yet");
  assert.equal(rateBps(withRate(s, 300)), 300);
  assert.equal(withRate(s, null), s, "a failed read keeps the last rate");
  const inside = join(s, "deposit", 5_000_000n, T)!;
  assert.equal(withRate(inside, 300), inside);
});

test("the sample survives a reload, and bad data starts again", () => {
  const s = join(newSampleVenus(256), "deposit", 7n, T)!;
  assert.deepEqual(unpackVenus(packVenus(s)), s);
  assert.deepEqual(unpackVenus("{"), newSampleVenus());
  assert.deepEqual(unpackVenus(undefined), newSampleVenus());
});

test("typed paths open the right page", () => {
  for (const [p, h] of [
    ["/app/vault", "#/vault"], ["/app/Position/", "#/position"], ["/app/proof", "#/proof"], ["/app/", null], ["/app/nope", null],
  ] as const) assert.equal(pathToHash(p), h, p);
  assert.equal(canonicalUrl({ pathname: "/app/position", search: "?sample=1", hash: "" }), "/app/?sample=1#/position");
  assert.equal(canonicalUrl({ pathname: "/app/vault", search: "", hash: "#/proof" }), "/app/#/proof");
  assert.equal(canonicalUrl({ pathname: "/app/", search: "", hash: "#/vault" }), null);
  assert.deepEqual(["", "#/nope", "#/position?from=0x1", "#/proof"].map(tabFromHash), ["vault", "vault", "position", "proof"]);
});

test("a share link opens the reader on the right wallet", () => {
  const who = `0x${"aB".repeat(20)}`;
  const link = shareLink({ origin: "https://x.test" }, who);
  assert.equal(link, `https://x.test/app/position?from=${who}`);
  const u = new URL(link);
  assert.equal(canonicalUrl(u), `/app/#/position?from=${who}`);
  assert.equal(holderFromHash(`#${canonicalUrl(u)!.split("#")[1]}`), who);
  assert.equal(canonicalUrl(new URL("https://x.test/app/position?from=nope")), "/app/#/position");
  assert.equal(holderFromHash("#/position?from=0x123"), null);
  assert.equal(holderFromHash("#/position"), null);
});

test("the server sends every short link to a page the app knows", () => {
  const cfg = JSON.parse(read("vercel.json"));
  const pages = cfg.redirects.filter((r: { destination: string }) => /^\/app\/[a-z]/.test(r.destination));
  assert.ok(pages.length >= 2);
  for (const r of pages) assert.ok(pathToHash(r.destination), r.source);
});

test("the guided tour reads back only steps it knows, in order", () => {
  assert.equal(parseLoop(null), null);
  assert.deepEqual(parseLoop(""), []);
  assert.deepEqual(parseLoop("share,nope,deposit"), ["deposit", "share"]);
  assert.equal(LOOP.length, 5);
});

test("links into a wallet app keep the page, since they can drop a #", () => {
  const who = `0x${"aB".repeat(20)}`;
  const at = (hash: string) => liveUrl({ origin: "https://x.test", hash });
  assert.equal(at("#/proof"), "https://x.test/app/proof");
  assert.equal(at(""), "https://x.test/app/vault");
  const shared = at(`#/position?from=${who}`);
  assert.equal(canonicalUrl(new URL(shared)), `/app/#/position?from=${who}`);
  const [mm, trust] = walletBrowserLinks(shared);
  assert.equal(mm.href, `https://metamask.app.link/dapp/x.test/app/position?from=${who}`);
  assert.equal(new URL(trust.href).searchParams.get("url"), shared);
  for (const l of [mm, trust]) assert.ok(!l.href.includes("#"));
});
