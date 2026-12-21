# Static analysis (Slither) and coverage

CI runs [Slither](https://github.com/crytic/slither) 0.11.6 on `LatticePayments.sol`, `LatticeYieldGate.sol` and the two Venus contracts on every push and fails on
any **high**-impact finding. There are none. Every medium and low finding is triaged below. The deployed vault
cannot change (its source is verified as an exact match on
[Sourcify](https://sourcify.dev/server/v2/contract/97/0x2ac578858e69881ed4114cfbb68521295ac91230)), so
anything worth fixing is listed for a reviewed v2 in [PRODUCTION.md](PRODUCTION.md).

Run it yourself:

```bash
cd contracts && npm ci
pip install slither-analyzer==0.11.6 solc-select && solc-select install 0.8.27 && solc-select use 0.8.27
slither contracts/LatticePayments.sol \
  --solc-remaps "@fhevm/solidity/=node_modules/@fhevm/solidity/ encrypted-types/=node_modules/encrypted-types/" \
  --filter-paths "node_modules|mocks" --exclude-dependencies
```

## Result (18 Dec 2026): 0 high, 22 medium, 13 low

| Finding | Count | Verdict |
|---|---:|---|
| `unused-return` on `FHE.allow`, `allowThis`, `allowTransient`, `makePubliclyDecryptable` | 17 | **Benign.** These return the same handle so calls can be chained. The permission is granted whether or not the return value is used. |
| `unused-return` on `token.confidentialTransfer` in `claim`, `refundClaim` and the `createClaim` refund | 3 | **Accepted, worth a v2 check.** The vault sends an escrowed amount it holds. The official token moves all of it or nothing, and the vault's token balance covers every escrow, so the amount that moved equals the escrow. A v2 could compare the two under FHE, as `runPayroll` and `withdraw` already do. |
| `reentrancy-no-eth` in `createClaim` | 1 | **Potential risk, not exploitable with the deployed token.** The claim is written after calls to the token. Re-entering would need the token to call back into the vault. In the official token's [ERC-7984 base](https://github.com/zama-ai/protocol-apps/blob/6226ea3/contracts/wrapper/src/wrapper/token/ERC7984Upgradeable.sol), `confidentialTransferFrom` and `confidentialTransfer` call no receiver; only the `…AndCall` functions do. But the token's owner can upgrade it. A v2 should record the claim before the calls (checks, effects, interactions). Listed in [PRODUCTION.md](PRODUCTION.md). |
| `reentrancy-no-eth` in `revealProof` | 1 | **Benign.** The only external call is Zama's `FHE.checkSignatures` (KMS verification), a protocol contract. A second reveal of the same proof reverts with `ProofAlreadyRevealed`. |
| `reentrancy-events`, `reentrancy-benign` | 7 | **Benign.** Events are emitted after calls to Zama's protocol contracts or the token. |
| `calls-loop` in `runPayroll` | 1 | **Accepted.** The loop is capped at 20 people (`MAX_PAYROLL_BATCH`) and each transfer is all-or-nothing. |
| `timestamp` | 5 | **Intended.** Claim expiry and proof locks are measured in hours to days. A validator can shift a timestamp by seconds. |

## Vault contract (21 Dec 2026): 0 high, 16 medium, 2 low

Same command, with `contracts/LatticeYieldGate.sol`. The deployed gate is an exact match on
[Sourcify](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a).

| Finding | Count | Verdict |
|---|---:|---|
| `unused-return` on `FHE.allow`, `allowThis`, `allowTransient` | 14 | **Benign.** As above: these return the same handle for chaining. |
| `unused-return` on `token.confidentialTransfer` in the minimum-check refund | 1 | **Accepted.** The gate sends back exactly what it just received in the same transaction, so it holds the amount. |
| `divide-before-multiply` in `_quote` | 1 | **Known, stated.** The yield rate for the time held is computed in whole parts per million, rounded down. Over very short holds it rounds to 0: at 14%, any hold under about 225 seconds earns no yield. That is why the 2-minute Dokime exit paid back the principal minus the fee, with no yield. Over a day at 4.80% the rate is 131 ppm, not 131.5. Rounding always favours the reserve, never the depositor's principal. A v2 could scale by the second. |
| `timestamp` in `exit` and `_quote` | 2 | **Intended.** Locks are minutes to days and yield is per second. A validator can shift a timestamp by seconds. |

## Venus contracts (21 Dec 2026): 0 high, 2 medium, 3 low

`contracts/venus/LatticeWrapper.sol` has no findings. `contracts/venus/VenusBatcher.sol` has five. Add
`@openzeppelin/=node_modules/@openzeppelin/` to the remaps in the command above.

| Finding | Count | Verdict |
|---|---:|---|
| `incorrect-equality` in `readyAt` and `dispatchBatch` | 2 | **Benign.** `0` means nobody has joined yet. It is a flag the contract sets itself, not a balance someone could shift. |
| `timestamp` in `readyAt`, `dispatchBatch` and `_executeRoute` | 3 | **Intended.** A batch waits 2 to 10 minutes and a refund waits a day. A validator can shift a timestamp by seconds. |

## Coverage

`cd contracts && npm run test:coverage` (18 tests, cleartext FHEVM):

| File | Lines | Statements |
|---|---:|---:|
| `LatticePayments.sol` | 93.4% | 93.0% |

The tests run against `MockConfidentialToken`, which moves `min(requested, balance)` on a short balance. The
official token moves all or nothing (see "Silent zero transfers" in [ARCHITECTURE.md](ARCHITECTURE.md)). The vault
checks what moved either way, but the "underfunded" tests exercise the mock's behaviour, not the real token's.
Aligning the mock is listed in [PRODUCTION.md](PRODUCTION.md) for review.
