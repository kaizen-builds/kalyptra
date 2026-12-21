# Path to production

What works today for the Lattice vaults, what stands between them and BNB Chain mainnet, and
what the app still lacks. Notes for the earlier payments contract are in [PAYMENTS.md](PAYMENTS.md).

## Ready today

| | Evidence |
|---|---|
| The vaults run on BSC testnet against the real Zama Protocol: create, fund the reserve, deposit, refusals, auditor read, exit | A fresh-wallet run, re-checked with no keys by `node evidence/verify-gate.mjs` |
| Deposit amounts are not on chain | The same script searches each deposit's and exit's calldata and logs for the plaintext amount |
| The deployed gate is this repo's source | [Sourcify exact match](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a), creation and runtime |
| Contract behaviour | 11 Hardhat tests for `LatticeYieldGate.sol` and 13 for the Venus vault on the FHEVM mock (42 in the repo, with the payments contract) |
| Static analysis | Slither in CI, 0 high, the rest triaged in [SLITHER.md](SLITHER.md) |
| A vault on a real market | Aphrodite ran the full loop on Venus's testnet: join, supply, claim, earn, leave ([record](../contracts/deployments/venus-vault.json)) |
| App | 97 unit tests (vault maths and terms against the deployment record, entry checks, minimum APY, guards, amounts, receipts); type-checked and built in CI |
| Shared access that expires and can be revoked | Granted, read and revoked on testnet through Zama's ACL ([delegation record](../contracts/deployments/delegation-testnet.json)) |

## Before mainnet

1. **Zama Protocol on BNB Chain mainnet.** The gate needs Zama's ACL, executor, KMS and relayer on chain 56. Zama
   plans it for Q1 2027; this repo has not confirmed the date.
2. **A real confidential stablecoin.** Testnet uses Zama's `cUSDCMock`. Mainnet needs the official wrapper for a real
   stablecoin from Zama's [token registry](https://github.com/zama-ai/protocol-registry). Its owner can upgrade, pause
   and block users, and can add observers who can decrypt balances ([CONFIDENTIALITY.md](CONFIDENTIALITY.md)). The
   app should say so.
3. **Real strategies in place of the mocks.** Only Aphrodite supplies a real market today, on testnet. In the other
   vaults nothing is invested and the APY is a fixed, simulated rate paid from a reserve the curator funds. Routing into Venus or Lista means the vault's total moving into each market is
   public, as any market supply is; each depositor's share stays encrypted. What each route would and would not hide:
   [STRATEGIES.md](STRATEGIES.md).
4. **An external audit** of `LatticeYieldGate.sol` and the Venus contracts. They are unaudited.
5. **Wallets.** Browser wallets work, and on a phone the app works inside a wallet app's browser. The WalletConnect QR
   (Reown) is wired but no paired run is recorded yet ([WALLET_RUN.md](WALLET_RUN.md)).
6. **The 10-minute operator window.** A deposit asks the wallet to let the gate move the depositor's cUSDC for 10
   minutes, because ERC-7984 has no per-amount allowance. The gate only pulls the exact encrypted amount, but a
   receiver-hook deposit (`confidentialTransferAndCall`) would remove the window. That changes token handling, so it
   needs a review before anyone makes it.
7. **Timing.** Deposit and exit times and addresses are public. Only Aphrodite batches, so elsewhere a shield followed by a
   deposit can be linked by timing. Batching, as in Zama's Confidential Vault, would blur that.
8. **Hosting hardening.** A Content Security Policy and other security headers in `vercel.json`.

## Out of scope

- Hiding who deposits. Lattice hides amounts, not addresses ([CONFIDENTIALITY.md](CONFIDENTIALITY.md)).
- A server that sends transactions for visitors without a wallet. The sample account covers the no-wallet walkthrough.
