# Check every number

`evidence/verify.mjs` re-reads every on-chain claim from BSC testnet. It needs Node 22, with no keys, no wallet and nothing to
install. The [On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml) workflow runs it on every push
to `main` and once a day. Addresses and hashes come from [`contracts/deployments/`](../contracts/deployments).

```bash
node evidence/verify.mjs             # run every check
node evidence/verify.mjs --readme    # ...then rewrite the README's measured table
```

| Part | What it checks |
|---|---|
| **The contracts** | All four were deployed by the recorded transactions. cU wraps U. cvU wraps Venus's own vU. Venus pays interest on this market now |
| **Without Lattice** | A plain supply to Venus shows its 100 USDT. This is the control: the search can find an amount when there is one |
| **The full loop** | Every step succeeded. Settling emitted Venus's own `Mint` and `Redeem` events. The totals are found in public data. The single amounts are not found in the deposits, the settlement or the claims |
| **In the app** | The same checks on the runs made with browser wallets |
| **Sharing** | Each share and take-back was sent by the owner to Zama's access contract, for this vault and this reader, in order |

**What it cannot check:** decrypted values, such as the 250.000033 that came back, or what the reader saw. Only the owner's key,
or a reader's while access lasts, can open those. They are recorded by the scripts in [`app/scripts/`](../app/scripts) and marked
"recorded" in the output.
