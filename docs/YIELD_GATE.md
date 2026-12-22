# Lattice vaults

The rules of the vault contract behind Hestia and Ploutos. Aphrodite, the Venus vault, is in [STRATEGIES.md](STRATEGIES.md).

## Status

| Part | Status |
| --- | --- |
| Contract `LatticeYieldGate.sol` | TEST. 11 Hardhat tests pass against the fhevm mock. |
| Deployed on BSC testnet | LIVE. Gate [`0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a`](https://testnet.bscscan.com/address/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a), deployed 21 Dec 2026. Hestia, Ploutos and Hermes created with funded reserves, plus Dokime, a 2-minute-lock proof vault. Record: `contracts/deployments/yield-gate.json`. |
| App (Vaults, Portfolio, Evidence), Live mode | LIVE. Real deposits, refusals, exits, portfolio and auditor read against the gate. |
| App, Sample mode | MOCK. Runs the same checks and maths as the contract, in the browser. |
| Strategies (Hestia, Ploutos, and the retired Hermes) | MOCK. Nothing is invested. APY is simulated and paid from a reserve the curator funds. |

## What one vault has

Public terms: name, simulated APY, risk, lock, entry fee, exit fee, minimum deposit, allowlist on or off, auditor address, and a strategy commitment.

The commitment is `keccak256` of the strategy document. Weights stay hidden. Anyone given the document can check it against the hash. The app has a check box for this.

## Who can read what

| Data | Readable by |
| --- | --- |
| Your position, yield and payout | You, and the vault's auditor if it names one |
| Reserve and fees | The curator |
| Strategy weights | The curator and whoever they share the document with. On chain: hash only |
| That you deposited or exited, when, depositor count | Everyone |
| Terms | Everyone |
| Shield and unshield amounts | Everyone |

ACL grants are permanent, so the auditor is shown before you deposit.

## Refusals

| Try | Result |
| --- | --- |
| Deposit into an approved-only vault without approval | `NotEligible(vaultId, account)` |
| Deposit into a paused vault | `VaultPaused` |
| Exit before the lock ends | `Locked(until)` |
| Exit with no position | `NoPosition` |
| Non-curator sets the allowlist, pauses or collects fees | `NotCurator` |
| Deposit more than you hold, or over the cap | Goes through, moves 0. Only you can tell |
| Deposit under the minimum | Goes through, the whole amount is sent straight back. Only you can decrypt the yes/no (`lastTicketOk`) |

## Entry checks, in order

1. Vault not paused. Public, reverts.
2. Wallet on the approved list (approved-only vaults). Public, reverts.
3. Position stays under the cap. Encrypted: over it, 0 is requested.
4. You hold the amount. Encrypted: the token moves 0 if not.
5. At least the minimum deposit. Encrypted: under it, the vault sends the amount back.

Checks 3 to 5 can't revert: a revert would tell everyone the amount was too small or too big. The depositor count moves either way, so it does not leak the result either.

## Trust model

- Pause blocks new deposits only. Exits always work.
- If the reserve can't cover the yield, exit pays principal with 0 yield, never part.
- No upgrades.

## How this differs from Zama's Confidential Vault

Zama's design batches deposits and decrypts only the batch total, so a deposit is hidden among the others in its batch.
This contract keeps each position encrypted, but deposit and exit times and depositor addresses are public, and there is no batching.
A one-person vault still hides the amount, but timing links your shield to your deposit.

## Live proof run, 21 Dec 2026

`app/scripts/gate-live-run.mjs`, fresh wallets, real chain-97 transactions
(full hashes in `contracts/deployments/yield-gate.json`):

- Stranger deposits into gated Ploutos: reverts `NotEligible`.
- 5 cUSDC into Hestia (min 10): refunded in full, `lastTicketOk` decrypts
  false, position 0.
- 500 cUSDC into Hestia: position decrypts 500. 1,000 into Ploutos:
  position decrypts 997.5 after the 0.25% entry fee.
- The named auditor decrypts the fresh wallet's Hestia position. The
  curator decrypts the Hestia reserve (500 cUSDC funded).
- Exit Hestia before the 1-day lock reverts `Locked`. Exit Hermes with no
  position reverts `NoPosition`.
- Dokime proof vault: 100 cUSDC in, exit after the 2-minute lock, position
  decrypts 0. The payout was the principal minus the 0.10% fee: the yield
  rate is counted in whole parts per million, so two minutes at 14% rounds
  to 0 ([SLITHER.md](SLITHER.md)).

Re-check all of it, no keys: `node evidence/verify-gate.mjs`.

Reserves funded: Hestia 500, Ploutos 1,000, Hermes 1,000, Dokime 100 cUSDC.
The auditor is a testnet demo wallet; its key is held outside the repo so
the auditor read can be demonstrated. That is a demo trust choice, said
plainly: a real auditor would hold their own key.
