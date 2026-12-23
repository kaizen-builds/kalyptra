# Submission text (HackQuest draft)

BNB Privacy Hackathon, Zama track. Deadline 15 Jan 2027, 23:59 UTC. Paste each part into the matching field.
Submitting is for the team to do.

## Project name

Lattice

## One line

Earn on Venus without showing how much you hold.

## Short description

On a public chain, a deposit is a public number tied to your address. Lattice is one private vault on top of Venus's own market
that hides that number with Zama FHE.

The money goes to Venus and earns Venus's rate. The liquidity stays where it is. How much is yours stays encrypted, and you
choose who else can see it, for how long, and when to take it back.

The vault holds U: United Stables, a dollar stablecoin with its own market on Venus. Live on BSC testnet with free test money. The code is unaudited.

## How it works

1. **Deposit.** Your amount is encrypted in your browser with Zama's SDK.
2. **Go together.** The contract adds up deposits while they are encrypted. Zama decrypts only the total, with a proof the
   contract checks, and that one number goes to Venus.
3. **Earn.** Each person gets an encrypted share that grows at Venus's rate.
4. **Share.** Give one address read access through Zama's access contract. It ends on a date, and you can take it back.
5. **Withdraw.** The same way back, as private U (cU), with interest. No lock. A button turns it into plain U, and that step is public.

No server, no owner, no pause, no upgrade, no fee.

## What stays encrypted

| Data | Who can read it |
|---|---|
| How much you deposit, hold and withdraw | You, and anyone you share with until it ends or you take it back |
| Your address, the vault, the time, and each group's total | Everyone |

The honest limit: alone in a group, the total is your amount. With two people, each can work out the other's.

## What is live, and how to check it

- Four contracts on BSC testnet, all exact Sourcify matches.
- The same 250 U was deposited twice: straight into Venus, where anyone can read it, and through Lattice, where nobody can.
- Two wallets put in 250 and 100 U. Only 350 was public. They got back 250.000033 and 100.000012.
- A reader was refused, given access, read the owner's exact number, lost access and was refused again.
- The same steps ran in the app with two browser wallets.
- `node evidence/verify.mjs` re-reads every transaction with no keys.
- 13 contract tests, 53 app tests and Slither run in CI.

## Mainnet path

Zama's network on BNB Chain mainnet, an outside audit, and larger groups. The full list is in docs/PRODUCTION.md. Venus and
Zama are not partners.

## Links

- App: https://lattice-vaults.vercel.app
- 90-second tour, no wallet: https://lattice-vaults.vercel.app/app/?judge=1#/vault
- For judges: https://lattice-vaults.vercel.app/judge/
- Code: https://github.com/kaizen-builds/lattice
- Pitch video, 1:49, narrated and captioned: https://lattice-vaults.vercel.app/demo/
- X thread: (to post, draft in docs/submission/X_THREAD.md)
