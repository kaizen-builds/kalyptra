# Check every number

`evidence/verify.mjs` re-reads every on-chain claim in the README from BSC testnet. It needs Node 22, with no keys,
no wallet and nothing to install.

```bash
node evidence/verify.mjs             # run every check
node evidence/verify.mjs --readme    # ...then rewrite the README's Measured block from the receipts
RPC_BSC_TESTNET=https://… node evidence/verify.mjs   # use your own RPC
```

It reads addresses and hashes from [`contracts/deployments/bsc-testnet.json`](../contracts/deployments/bsc-testnet.json)
and nowhere else. Each check prints `ok` or `FAIL`. The run ends with `N checks passed, M failed` and exits 1 if
anything failed. The [On-chain proof](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml)
workflow runs it on every push to `main` and once a day.

## What each part checks

| Part | What it checks |
|---|---|
| **Deployments** | Every recorded address has code on chain 97. USDCMock and cUSDCMock have 6 decimals. cUSDCMock's `underlying()` is USDCMock. The vault's `token()` is cUSDCMock. The vault was created by the recorded deploy transaction, from the recorded deployer, in the recorded block |
| **Live run** | All 12 transactions of the 18 Dec run succeeded, were sent from the recorded wallet and went to the recorded contract |
| **What each transaction did** | Read from each transaction's own logs. Mint: 1,000 USDC, amount public. Add funds: 1,000 USDC in, cUSDC out as an encrypted amount. Private send: two addresses and a handle. Operator: the vault was allowed until the recorded time, and that time has passed. Vault deposit: `Deposited(wallet)` with no amount. Payroll: the recorded run id, 2 people, one encrypted transfer to each. Claim link: locked to the recorded wallet, no amount, claimed and not refunded today. Proof: threshold 300 USDC, answer YES, and `getProof(0)` agrees today. Cash out: 10 USDC back, amount public |
| **Privacy** | Each hidden amount (25, 600, 100, 150, 50 USDC) is searched as its 8-byte value in the calldata, every log topic and every log's data of its transaction. It must not be found. As a control, the same search must find the public amounts: 1,000 in the mint and the add-funds step, 300 in the proof and 10 in the cash out |
| **Measured** | Gas per step and the chain time of the whole loop, from the receipts and block timestamps. Printed, and written to the README with `--readme` |

## What it cannot check

- **The decrypted values.** 25, 125, 150 and 175 were read by each wallet with its own permit during the run. You
  would need those wallets to read them again, so the README labels them as recorded. The rule that only the
  right wallet can decrypt is tested in `contracts/test/KalyptraVault.ts`.
- **That the search is the whole story.** Not finding a plaintext amount shows it was not published in that form.
  The confidentiality argument itself, and what can still be inferred, is in [CONFIDENTIALITY.md](CONFIDENTIALITY.md).

The event and function selectors the script uses are checked against the contract source by
`app/test/evidence.test.ts`, so a renamed event fails the tests rather than the script.
