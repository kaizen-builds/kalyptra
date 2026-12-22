# Check every number

`evidence/verify-gate.mjs` re-reads every on-chain claim from BSC testnet. It needs Node 22, with no keys, no wallet and
nothing to install. The [On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml) workflow runs it
on every push to `main` and once a day. Addresses and hashes come from [`contracts/deployments/`](../contracts/deployments).

```bash
node evidence/verify-gate.mjs             # run every check
node evidence/verify-gate.mjs --readme    # ...then rewrite the README's gate-measured block
```

| Part | What it checks |
|---|---|
| **Deployment** | The gate has code on chain 97, was created by the recorded transaction in the recorded block, its `token()` is cUSDCMock and its `vaultCount()` is 4 |
| **Vaults** | For each vault, `getVault` decoded: name, curator, simulated APY, risk, lock, fees, allowlist rule, auditor, strategy hash and minimum all equal the record. Not paused. Depositors at least the recorded count. Its `VaultCreated` and `ReserveFunded` events are in the recorded transactions |
| **Deposits** | Each recorded deposit succeeded and emitted `Deposited` for the fresh wallet and the right vault |
| **Refusals** | The stranger's deposit reverted, and replayed today it still fails with `NotEligible`, and the stranger is still not eligible. The early exit reverted one minute after a deposit into a 1-day lock. The Hermes exit reverted, and replayed today fails with `NoPosition` |
| **Exit after the lock** | The Dokime exit succeeded 126 seconds after the deposit, past its 120-second lock, and emitted `Exited` |
| **Privacy** | 5, 100, 500 and 1,000 cUSDC and the 997.5 position are searched as 8-byte values in each run transaction's calldata, log topics and log data. They must not be found. One exception is reported, not hidden: Zama's executor logs a vault's public minimum when it compares a deposit with it, so that one word is skipped where it equals the vault's public `minTicket`. As a control, the public 1,000 minimum must be found in Ploutos's `createVault` |
| **Venus on testnet** | vUSDT's `underlying()` is the recorded test USDT and it is listed on the comptroller. The four recorded steps (faucet, approve, supply, redeem) succeeded from the recorded wallet, and the supply and redeem emitted Venus's `Mint` and `Redeem` events, since a failed Venus call can return an error code without reverting. Prints today's supply rate |
| **The Venus vault** | The four contracts exist and were created by the recorded transactions. cvU wraps Venus's own vU. Every step of the two-wallet loop succeeded, and settling emitted Venus's `Mint` and `Redeem`. The amounts 250 and 100 are not in the deposits, the settlement or the claims. As controls, the 350 total and the first public wrap are found. Venus's rate is above 0 today. The amounts received (250.000033 and 100.000012) are recorded: only those wallets can decrypt them. The same for the app run in [`venus-app-run.json`](../contracts/deployments/venus-app-run.json) |
| **In the app** | From [`app-run.json`](../contracts/deployments/app-run.json): all 14 transactions two fresh wallets sent from the app succeeded, from those wallets. Both deposits emitted `Deposited`, and their amounts are not in calldata or logs. As a control, the same amounts are found in the public shield before them. Each grant and revoke went to Zama's ACL for this gate and auditor, in that order |
| **Measured** | Gas per step from the receipts, written to the README with `--readme` |

It cannot check the decrypted values (500, 997.5, the auditor's read, the curator's reserve read, "did not count"):
those need the wallets' keys, so the README labels them as recorded. The rules behind them are tested in
`contracts/test/LatticeYieldGate.ts`. The app's own copy of the terms and hashes is checked against the record by
`app/test/gate-record.test.ts`.
