// One token, one name. The vault holds U, so nothing we publish may call it
// anything else, and the plain example must be the same token and amount.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { RUN } from "../src/lib/proof.ts";
import { TOKEN, TOKEN_LINE, VENUS } from "../src/lib/venus.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const plain = JSON.parse(readFileSync(join(ROOT, "contracts/deployments/venus-plain.json"), "utf8"));
const files = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const text = ["README.md", "SECURITY.md", ...files("docs"), ...files("landing"), ...files("app/src"), ...files("evidence"), ...files("app/scripts")]
  .filter((f) => /\.(md|html|js|mjs|ts|tsx)$/.test(f))
  .map((f) => [f, readFileSync(join(ROOT, f), "utf8")] as const);

test("the token's name and address match what the chain said", () => {
  assert.deepEqual([plain.token.symbol, plain.token.name, plain.vToken.symbol], [TOKEN.symbol, TOKEN.name, TOKEN.market]);
  assert.equal(plain.token.address.toLowerCase(), VENUS.asset.toLowerCase());
  assert.equal(plain.vToken.address.toLowerCase(), VENUS.vToken.toLowerCase());
});

test("the plain example is the same amount of the same token, and linked everywhere", () => {
  assert.equal(BigInt(plain.amount), BigInt(RUN.a.in) * 10n ** 18n);
  assert.equal(RUN.plain, plain.steps.supply.tx);
  for (const f of ["README.md", "docs/PROOF.md", "landing/index.html", "landing/judge/checks.js"])
    assert.ok(text.find(([n]) => n === f)![1].includes(plain.steps.supply.tx), f);
});

test("no other token is named, and there are no em dashes", () => {
  for (const [f, t] of text) assert.ok(!/USD[TC]|BUSD|FDUSD|\u2014/.test(t), f);
});

test("the plain-words line reads the same on the site, in the README and in the proof", () => {
  for (const f of ["landing/index.html", "docs/PROOF.md"]) assert.ok(text.find(([n]) => n === f)![1].includes(TOKEN_LINE), f);
  assert.ok(text.find(([n]) => n === "README.md")![1].replaceAll("**", "").includes(TOKEN_LINE));
});
