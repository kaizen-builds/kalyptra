# Static analysis (Slither)

CI runs [Slither](https://github.com/crytic/slither) 0.11.6 on both contracts on every push, and fails on any **high**-impact
finding. There are none. Every medium and low finding is explained below.

Run it yourself:

```bash
cd contracts && npm ci
pip install slither-analyzer==0.11.6 solc-select && solc-select install 0.8.27 && solc-select use 0.8.27
for c in LatticeWrapper VenusBatcher; do
  slither contracts/venus/$c.sol \
    --solc-remaps "@fhevm/solidity/=node_modules/@fhevm/solidity/ encrypted-types/=node_modules/encrypted-types/ @openzeppelin/=node_modules/@openzeppelin/" \
    --filter-paths "node_modules|mocks" --exclude-dependencies
done
```

## Result, 21 Dec 2026: 0 high, 2 medium, 3 low

`contracts/venus/LatticeWrapper.sol` has no findings. `contracts/venus/VenusBatcher.sol` has five.

| Finding | Count | Verdict |
|---|---:|---|
| `incorrect-equality` in `readyAt` and `dispatchBatch` | 2 | **Benign.** `0` means nobody has joined yet. It is a flag the contract sets itself, not a balance someone could shift. |
| `timestamp` in `readyAt`, `dispatchBatch` and `_executeRoute` | 3 | **Intended.** A batch waits 2 to 10 minutes and a refund waits a day. A validator can shift a timestamp by seconds. |
