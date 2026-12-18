// Ids the app derives before it calls the vault. Pure, so they are unit
// tested (app/test/ids.test.ts).

import { encodeAbiParameters, keccak256, parseAbiParameters, type Address, type Hex } from "viem";

/**
 * One payroll run id per employer, pay period and list. The vault refuses a
 * run id it has seen before (PayrollRunAlreadyUsed), so pressing "Pay" twice
 * for the same list and period pays once. Paying the same list again needs a
 * different period. Addresses are compared case-insensitively and amounts by
 * value (base units), so retyping the list the same way gives the same id.
 */
export function payrollRunId(
  employer: Address,
  period: string,
  lines: readonly { address: string; amount: bigint }[],
): Hex {
  return keccak256(
    encodeAbiParameters(parseAbiParameters("address, string, address[], uint256[]"), [
      employer,
      period.trim().replace(/\s+/g, " ").toLowerCase(),
      lines.map((l) => l.address.toLowerCase() as Address),
      lines.map((l) => l.amount),
    ]),
  );
}

const HEX32 = /^0x[0-9a-fA-F]{64}$/;

/**
 * The claim a pasted link points at. Accepts the whole link (the secret is in
 * `secret=` after the #) or the bare secret. The claim id is keccak256 of the
 * secret, exactly as the vault computes it in `claim`.
 */
export function claimFromLink(text: string): { secret: Hex; claimId: Hex } | null {
  const t = text.trim();
  const m = /[#?&]secret=(0x[0-9a-fA-F]{64})(?:&|$)/.exec(t);
  const secret = m ? m[1] : HEX32.test(t) ? t : null;
  if (!secret) return null;
  return { secret: secret as Hex, claimId: keccak256(secret as Hex) };
}
