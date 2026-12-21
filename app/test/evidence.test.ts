// evidence/verify.mjs has no dependencies, so it carries event topics and
// function selectors as hex constants. This checks every one against viem.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { toEventSelector, toFunctionSelector } from "viem";

const src = readFileSync(new URL("../../evidence/verify.mjs", import.meta.url), "utf8");

const EVENTS: Record<string, string> = {
  Transfer: "Transfer(address,address,uint256)",
  Approval: "Approval(address,address,uint256)",
  ConfidentialTransfer: "ConfidentialTransfer(address,address,bytes32)",
  OperatorSet: "OperatorSet(address,address,uint48)",
  Deposited: "Deposited(address)",
  PayrollRun: "PayrollRun(address,bytes32,uint256)",
  ClaimCreated: "ClaimCreated(bytes32,address,address,uint64)",
  ClaimRedeemed: "ClaimRedeemed(bytes32,address)",
  ProofCreated: "ProofCreated(uint256,address,uint64,uint64)",
  ProofRevealed: "ProofRevealed(uint256,bool)",
};
const FUNCTIONS: Record<string, string> = {
  decimals: "decimals()",
  underlying: "underlying()",
  token: "token()",
  getProof: "getProof(uint256)",
  getClaim: "getClaim(bytes32)",
};

function constant(name: string): string | undefined {
  return src.match(new RegExp(`\\n\\s+${name}: "(0x[0-9a-f]+)"`))?.[1];
}

describe("evidence/verify.mjs constants", () => {
  for (const [name, sig] of Object.entries(EVENTS)) {
    it(`topic ${name} is keccak256("${sig}")`, () => {
      assert.equal(constant(name), toEventSelector(sig));
    });
  }
  for (const [name, sig] of Object.entries(FUNCTIONS)) {
    it(`selector ${name} is ${sig}`, () => {
      assert.equal(constant(name), toFunctionSelector(sig));
    });
  }
  it("the vault's event signatures match LatticePayments.sol", () => {
    const sol = readFileSync(new URL("../../contracts/contracts/LatticePayments.sol", import.meta.url), "utf8");
    const flat = sol.replace(/\s+/g, " ");
    assert.match(flat, /event Deposited\(address indexed account\)/);
    assert.match(flat, /event PayrollRun\(address indexed employer, bytes32 indexed runId, uint256 recipientCount\)/);
    assert.match(flat, /event ClaimCreated\( bytes32 indexed claimId, address indexed funder, address boundTo, uint64 expiry \)/);
    assert.match(flat, /event ClaimRedeemed\(bytes32 indexed claimId, address indexed claimant\)/);
    assert.match(flat, /event ProofCreated\( uint256 indexed proofId, address indexed holder, uint64 threshold, uint64 expiresAt \)/);
    assert.match(flat, /event ProofRevealed\(uint256 indexed proofId, bool outcome\)/);
  });
});
