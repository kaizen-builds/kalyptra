// evidence/verify-gate.mjs has no dependencies, so it carries event topics and
// function selectors as hex constants. This checks them against viem.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

import { toEventSelector, toFunctionSelector, type AbiEvent, type AbiFunction } from "viem";

import { GATE_ABI } from "../src/lib/abi.ts";

const src = readFileSync(new URL("../../evidence/verify-gate.mjs", import.meta.url), "utf8");
const constant = (name: string) => src.match(new RegExp(`\\n\\s+${name}: "(0x[0-9a-f]+)"`))?.[1];
const event = (name: string) => toEventSelector(GATE_ABI.find((x) => x.type === "event" && x.name === name) as AbiEvent);
const fn = (name: string) => toFunctionSelector(GATE_ABI.find((x) => x.type === "function" && x.name === name) as AbiFunction);

it("the on-chain checker looks for the vault contract's real events and functions", () => {
  assert.equal(constant("VaultCreated"), event("VaultCreated"));
  assert.equal(constant("GateDeposited"), event("Deposited"));
  assert.equal(constant("Exited"), event("Exited"));
  assert.equal(constant("ReserveFunded"), event("ReserveFunded"));
  for (const name of ["token", "vaultCount", "getVault", "isEligible"]) assert.equal(constant(name), fn(name), name);
  assert.equal(constant("gateDeposit"), fn("deposit"));
  assert.equal(constant("gateExit"), fn("exit"));
});
