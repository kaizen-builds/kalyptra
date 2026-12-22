# Submission text (HackQuest draft)

BNB Privacy Hackathon, Zama track. Deadline 15 Jan 2027, 23:59 UTC. Paste each part into the matching field.
Submitting is for the team to do.

## Project name

Lattice

## One line

Earn on BNB Chain without showing how much you hold. You choose who can see it.

## Short description

On a public chain, a vault position is a public number tied to your address. Lattice encrypts it with Zama FHE.

One loop: choose a vault, deposit sealed, earn, choose who sees it, exit. The chain sees that you deposited, which vault
and when. It does not see how much.

Live on BSC testnet against the real Zama Protocol, with three vaults. Aphrodite batches encrypted deposits into Venus's
testnet market and earns its real rate. Hestia and Ploutos are demos: nothing is invested and their APY is simulated. The code is unaudited.

## What stays encrypted, and who can decrypt it

| Data | Who can read it |
|---|---|
| Deposit amount, position, simulated yield, payout | The depositor, the vault's named auditor (shown before deposit, permanent), and anyone the depositor shares access with until it expires or is revoked |
| Result of the encrypted entry checks | The depositor only |
| Reserve balance and fees | The curator |
| Address, vault, deposit and exit times, shield and unshield amounts | Everyone |

## How it works

1. **Choose a vault.** Set a minimum APY and the app refuses anything below it before your wallet is asked.
2. **Deposit, sealed.** The amount is encrypted in the browser with Zama's SDK. A rule that leaks nothing refuses out loud,
   like a wallet that is not approved. A rule about the amount can't revert without telling everyone, so a deposit that is
   too small is sent back whole, and only the depositor can decrypt why.
3. **Earn.** Aphrodite batches encrypted deposits, publishes one total and supplies it to Venus.
4. **Choose who sees it.** You, the vault's named auditor where there is one, and in Hestia and Ploutos anyone you share
   with through Zama's ACL, until it runs out or you take it back.
5. **Exit.** Principal, interest, fee and payout, line by line. A paused vault can't block it.

## What is live, and how to check it

- Vault contract at `0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a` on
  BSC testnet, an exact Sourcify match.
- A fresh-wallet run: deposits, three refusals, an auditor read and a full exit. `node evidence/verify-gate.mjs`
  re-reads every transaction with no keys.
- Shared access: an auditor read 500 cUSDC, the holder revoked, and the next read was refused.
- The Venus vault: two wallets put 250 and 100 test U into one batch, only the 350 total was public, and they got
  250.000033 and 100.000012 back.
- 24 contract tests (11 for the vault contract, 13 for the Venus vault), 79 app tests and Slither run in CI.

## Mainnet path

Venus and Lista, once Zama's BNB Chain mainnet is live (expected Q1 2027), plus an external audit first. On mainnet the
vault's total moving into each market would be public, as any market supply is; each depositor's share of it stays
encrypted. What each real strategy would and would not hide is in docs/STRATEGIES.md. None of these protocols is a
partner today.

## Links

- App: https://lattice-vaults.vercel.app
- 90-second judge loop, no wallet: https://lattice-vaults.vercel.app/app/?judge=1#/vault/ploutos
- For judges: https://lattice-vaults.vercel.app/judge/
- Code: https://github.com/kaizen-builds/lattice
- Demo video, captioned, sample account: https://lattice-vaults.vercel.app/demo/
- X thread: (to post, draft in docs/submission/X_THREAD.md)
