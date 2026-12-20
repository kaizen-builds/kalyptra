# Yield vaults (KalyptraYieldGate)

Earn simulated yield on encrypted cUSDC. Pick a vault, check its terms, deposit in one step.

## Status

| Part | Status |
| --- | --- |
| Contract `KalyptraYieldGate.sol` | TEST. 11 Hardhat tests pass against the fhevm mock. |
| Deployed on BSC testnet | PLANNED. Not deployed yet. Live mode shows the catalogue and disables deposits. |
| App (Vaults, Portfolio, Evidence), Sample mode | MOCK. Runs the same checks and maths as the contract, in the browser. |
| Strategies (Hestia, Ploutos, Hermes) | MOCK. Nothing is invested. APY is simulated and paid from a reserve the curator funds. |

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
