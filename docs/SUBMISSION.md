# Submission text (HackQuest draft)

BNB Privacy Hackathon, Zama track. Deadline 15 Jan 2027, 23:59 UTC. Paste each part into the matching field.
Submitting is for the team to do.

## Project name

Lattice

## One line

Confidential vaults on top of BNB Chain markets: the liquidity stays where it is, and each depositor's position is
encrypted with Zama FHE.

## Short description

Lending and yield on a public chain publish every depositor's size. Lattice is a confidential vault layer that sits on
top of the markets that already exist. A depositor shields USDC into cUSDC, deposits an encrypted amount into a vault,
and exits after the lock. The chain sees that they deposited, which vault and when, never how much. Lattice is not a
new lending market and not a credit product.

Live on BSC testnet against the real Zama Protocol, with three vaults. On testnet every strategy is a mock and the APY
is simulated from a reserve the curator funds. The code is unaudited.

## What stays encrypted, and who can decrypt it

| Data | Who can read it |
|---|---|
| Deposit amount, position, simulated yield, payout | The depositor, the vault's named auditor (shown before deposit, permanent), and anyone the depositor shares access with until it expires or is revoked |
| Result of the encrypted entry checks | The depositor only |
| Reserve balance and fees | The curator |
| Strategy weights | Hidden behind an on-chain commitment; the public sees buckets only |
| Address, vault, deposit and exit times, shield and unshield amounts | Everyone |

## How it works

1. Shield: test USDC becomes cUSDC (Zama's ERC-7984 wrapper). This step is public.
2. Deposit: the amount is encrypted in the browser with Zama's SDK. Pause and the approved list are public checks and
   revert with a named reason. Checks on the amount (cap, balance, minimum) run on ciphertext and can't revert without
   leaking it, so a failed one moves 0 or sends the whole amount back, and only the depositor can decrypt why.
3. Exit after the lock: principal plus simulated yield, minus the exit fee. A paused vault can't block it. If the
   reserve is short, the depositor gets principal back with 0 yield, never part.
4. Auditor access: each vault can name one auditor on chain. Depositors can also share read access that expires,
   through Zama's ACL delegation, and revoke it sooner.

## What is live, and how to check it

- Vault contract at `0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a` on
  BSC testnet, an exact Sourcify match.
- A fresh-wallet run: deposits, three refusals, an auditor read and a full exit. `node evidence/verify-gate.mjs`
  re-reads every transaction with no keys.
- Shared access: an auditor read 500 cUSDC, the holder revoked, and the next read was refused.
- The planned route: a plain USDT supply and redeem on Venus testnet, checked and not connected.
- 29 contract tests (11 for the vault contract), 87 app tests and Slither run in CI.

## Mainnet path

Venus and Lista, once Zama's BNB Chain mainnet is live (expected Q1 2027), plus an external audit first. On mainnet the
vault's total moving into each market would be public, as any market supply is; each depositor's share of it stays
encrypted. What each real strategy would and would not hide is in docs/STRATEGIES.md. None of these protocols is a
partner today.

## Links

- App (preview, the only link to submit until production is promoted): https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app
- Sample account, no wallet: https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/?sample=1
- Code: https://github.com/kaizen-builds/lattice/tree/lattice-fix (the lattice-fix branch; main still holds the earlier build)
- Walkthrough video, 61 s, captioned, Sample mode: https://github.com/kaizen-builds/lattice/blob/lattice-fix/docs/video/lattice-walkthrough.mp4
- X thread: (to post, draft in docs/X_THREAD.md)
