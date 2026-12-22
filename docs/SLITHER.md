# Static analysis (Slither)

CI runs [Slither](https://github.com/crytic/slither) 0.11.6 on `LatticeYieldGate.sol` and the two Venus contracts on every push and
fails on any **high**-impact finding. There are none. Every medium and low finding is triaged below.

Run it yourself:

```bash
cd contracts && npm ci
pip install slither-analyzer==0.11.6 solc-select && solc-select install 0.8.27 && solc-select use 0.8.27
slither contracts/LatticeYieldGate.sol \
  --solc-remaps "@fhevm/solidity/=node_modules/@fhevm/solidity/ encrypted-types/=node_modules/encrypted-types/" \
  --filter-paths "node_modules|mocks" --exclude-dependencies
```

## Vault contract (21 Dec 2026): 0 high, 16 medium, 2 low

The deployed gate is an exact match on
[Sourcify](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a).

| Finding | Count | Verdict |
|---|---:|---|
| `unused-return` on `FHE.allow`, `allowThis`, `allowTransient` | 14 | **Benign.** These return the same handle so calls can be chained. The permission is granted either way. |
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
