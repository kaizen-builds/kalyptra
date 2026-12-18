# Path to production

What works today, what stands between Kalyptra and BNB Chain mainnet, and which changes need an independent
review before anyone makes them. Every "today" line is checked by `node evidence/verify.mjs` or by CI.

## Ready today

| | Evidence |
|---|---|
| The whole loop runs on BSC testnet against the real Zama Protocol: mint, shield, private send, vault, payroll, claim link, proof of funds, cash out | 12 transactions, all re-checked on chain: `node evidence/verify.mjs` |
| Hidden amounts are not on chain | The same script searches every private transaction's calldata and logs for the plaintext amount: none found. Control rows find the public ones (mint, shield, cash out, proof threshold) |
| The deployed vault is this repo's source | [Sourcify exact match](https://sourcify.dev/server/v2/contract/97/0x2f1456db5efacefbd4977c031dd919df8b0e0e27), creation and runtime |
| Contract behaviour | 18 Hardhat tests, 93% line coverage on `KalyptraVault.sol` ([SLITHER.md](SLITHER.md#coverage)) |
| Static analysis | Slither in CI, 0 high, every other finding triaged in [SLITHER.md](SLITHER.md) |
| App | 43 unit tests (amount parsing, CSV, payroll run ids, claim links, transaction outcomes, contract error names, proof-script constants); type-checked; built in CI |

## Before mainnet

1. **Zama Protocol on BNB Chain mainnet.** Kalyptra needs Zama's ACL, executor, KMS and relayer on chain 56.
   The deployment record notes mainnet as planned for Q1 2027. This repo has not confirmed that date.
2. **A real confidential stablecoin.** Testnet uses Zama's `cUSDCMock`. Mainnet needs the official wrapper for a
   real stablecoin from Zama's [token registry](https://github.com/zama-ai/protocol-registry). Its owner can
   upgrade, pause and block users, and can add observers who can decrypt every balance
   ([CONFIDENTIALITY.md](CONFIDENTIALITY.md)). Users must accept that trust, and the app should say so.
3. **An external audit** of `KalyptraVault.sol`, after the v2 changes below.
4. **Wallets.** The app connects to browser wallets only. Phones need WalletConnect or a similar connector.
5. **Hosting hardening.** Add a Content Security Policy and other security headers in `vercel.json`. Pin the
   relayer URL per network.
6. **Gas at full size.** A 2-person payroll used 1,483,194 gas (measured). A 20-person run has not been measured.
   By extrapolation it is roughly 14M gas, well under BSC testnet's 100M block gas limit. Measure it before raising
   or keeping the cap.

## Changes that need independent review (not made)

R2 to R5 touch token accounting, permissions or confidential transfers. Per this project's rules they are written
up here, not implemented. R1 and R6 changed only the app, called functions the vault already had, and were done
on 18 Dec 2026.

| # | Change | Why | Where |
|---|---|---|---|
| R1 | **Done, 18 Dec.** Payroll run id: one per pay period, not one per click. The id is derived from the employer, the list and a "Pay period" field (`app/src/lib/ids.ts`), so the contract's existing `PayrollRunAlreadyUsed` check stops a second press. The app reads `payrollRunUsed` first and says "Already paid". | Double-pay risk | `app/`, no contract change |
| R2 | **Record a claim before calling the token** (checks, effects, interactions) in `createClaim`. | Slither `reentrancy-no-eth`. Not exploitable with the deployed token, which never calls back on these functions, but that token is upgradeable | v2 `KalyptraVault.sol` |
| R3 | **Compare what moved** in `claim` and `refundClaim`, as `runPayroll` and `withdraw` already do. | Slither `unused-return` on `confidentialTransfer` | v2 `KalyptraVault.sol` |
| R4 | **Make the test token all-or-nothing**, like the official one. `MockConfidentialToken` moves `min(requested, balance)`, so the "underfunded" tests exercise a behaviour mainnet will not have. | Test fidelity | `contracts/contracts/mocks/MockConfidentialToken.sol`, `contracts/test/` |
| R5 | **Fund the vault without an operator.** ERC-7984 operators can move any amount until they expire. The app asks for 10 minutes, and the 18 Dec run used the same window (`verify.mjs` reports 599 s). The official token's `confidentialTransferAndCall` sends to a receiver hook, so a v2 vault could accept deposits pushed by the user and never need an operator. | Smaller permission | v2 `KalyptraVault.sol`, app |
| R6 | **Done, 18 Dec.** Withdraw and refund in the app. The vault card has "Take out" (`withdraw`, disabled while a proof locks the vault), and Claim links has "Take back a link nobody claimed" (`refundClaim`, after expiry, funder only). | Users can always get money back | `app/`, no contract change |

## Out of scope

- Hiding who pays whom. Kalyptra hides amounts, not addresses ([CONFIDENTIALITY.md](CONFIDENTIALITY.md)).
- A server that sends transactions for visitors without a wallet. That would hold a private key, and Sample mode
  covers the no-wallet walkthrough without one.
