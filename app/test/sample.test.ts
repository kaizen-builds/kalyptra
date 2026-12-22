import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  BATCH_WAIT, SAMPLE_OTHER, SAMPLE_START, SAMPLE_U, SAMPLE_USDC,
  advance, batchTotal, join, leave, newSampleVenus, packVenus, unpackVenus, worth,
} from "../src/lib/sample.ts";
import { LOOP, parseLoop } from "../src/lib/loop.ts";
import { canonicalUrl, pathToHash } from "../src/lib/route.ts";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const n = (v: bigint) => (Number(v) / 1e6).toLocaleString("en-US");
const T = 1_800_000_000;
const DAY = 86_400;

test("the sample starts with what the copy says", () => {
  assert.equal(SAMPLE_START, `${n(SAMPLE_USDC)} private cUSDC, ${n(SAMPLE_U)} private U and no positions`);
  for (const f of ["landing/judge/index.html", "README.md"]) assert.ok(read(f).replace(/\s+/g, " ").includes(SAMPLE_START), f);
  assert.equal(newSampleVenus().held, 0n);
});

test("sample Aphrodite: deposit, close, settle, claim, earn, withdraw, claim", () => {
  let s = join(newSampleVenus(), "deposit", 400_000_000n, T)!;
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

test("sample Aphrodite never moves more than you hold, and runs one batch at a time", () => {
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

test("the sample survives a reload, and bad data starts again", () => {
  const s = join(newSampleVenus(), "deposit", 7n, T)!;
  assert.deepEqual(unpackVenus(packVenus(s)), s);
  assert.deepEqual(unpackVenus("{"), newSampleVenus());
  assert.deepEqual(unpackVenus(undefined), newSampleVenus());
});

test("typed paths open the right page", () => {
  for (const [p, h] of [
    ["/app/vaults", "#/vaults"], ["/app/portfolio/", "#/portfolio"], ["/app/evidence", "#/evidence"],
    ["/app/vault/Aphrodite", "#/vault/aphrodite"], ["/app/vaults/hestia", "#/vault/hestia"], ["/app/dashboard", "#/dashboard"],
    ["/app/", null], ["/app/nope", null],
  ] as const) assert.equal(pathToHash(p), h, p);
  assert.equal(canonicalUrl({ pathname: "/app/vault/hestia", search: "?sample=1", hash: "" }), "/app/?sample=1#/vault/hestia");
  assert.equal(canonicalUrl({ pathname: "/app/vaults", search: "", hash: "#/evidence" }), "/app/#/evidence");
  assert.equal(canonicalUrl({ pathname: "/app/", search: "", hash: "#/vaults" }), null);
});

test("the server sends every short link to a page the app knows", () => {
  const cfg = JSON.parse(read("vercel.json"));
  const pages = cfg.redirects.filter((r: { destination: string }) => /^\/app\/[a-z]/.test(r.destination));
  assert.ok(pages.length >= 5);
  for (const r of pages) assert.ok(pathToHash(r.destination.replace(":name", "hestia")), r.source);
});

test("the judge loop reads back only steps it knows, in order", () => {
  assert.equal(parseLoop(null), null);
  assert.deepEqual(parseLoop(""), []);
  assert.deepEqual(parseLoop("exit,nope,refusal"), ["refusal", "exit"]);
  assert.equal(LOOP.length, 5);
});
