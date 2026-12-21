# Redeploy: how the current gate was made

Done on 21 Dec 2026, and merged to `main`. Kept so anyone can repeat it with their own wallets. The contracts are
`LatticeYieldGate` (the vaults) and `LatticePayments` (the earlier payments contract), the same code as before the
rename apart from names and comments.

Ploutos also changed in that redeploy: its mock strategy is stablecoin supply on lending markets, not credit, so its
strategy hash differs from the earlier gate's.

## What you need

- Node 22.23.4 or newer and npm 10.
- The deployer wallet's key in a file outside the repo, with about 0.3 test BNB on BSC testnet. It becomes the curator.
- The same `KEYS_FILE` as the 20 Dec run, so the demo auditor keeps its address. A new file works too; the auditor
  address then changes and the app is updated to match.
- A **new, empty** `STATE_FILE`. The old one would make the script skip the deploy.

## Steps

```bash
cd contracts && npm ci && npm run compile && npm test     # 29 tests, writes the artifacts the scripts read
cd ../app && npm ci

# 1. Deploy LatticeYieldGate, create the 4 vaults, fund reserves, run the full loop (about 15 minutes)
DEPLOYER_KEY_FILE=/path/deployer.key KEYS_FILE=/path/gate-keys.json \
STATE_FILE=/path/gate-state-new.json node scripts/gate-live-run.mjs

# 2. Auditor access that expires and is revoked, against the new gate.
#    holder.key: the "fresh" key from gate-keys.json, which now holds a Hestia position. delegate.key: any other test wallet.
HOLDER_KEY_FILE=/path/holder.key DELEGATE_KEY_FILE=/path/delegate.key node scripts/delegate-run.mjs

# 3. Optional: the payments contract under its new name
KEYS_FILE=/path/payments-keys.json STATE_FILE=/path/payments-state-new.json NODE_USE_ENV_PROXY=1 node scripts/live-run.mjs

# 4. Verify the source on Sourcify (both addresses from the records the scripts wrote)
cd ../contracts && npx hardhat verify --network bscTestnet <LatticeYieldGate address>

# 5. Push the new records
git add ../contracts/deployments && git commit -m "Records for the Lattice redeploy" && git push
```

Each script writes its public record to `contracts/deployments/` and never prints a key. If step 4's command differs
in your Hardhat version, upload `contracts/artifacts/build-info/*.json` at https://verify.sourcify.dev instead.

## After the push

Update the app's addresses, deploy block and evidence hashes from the new records, run `node evidence/proof.mjs` and
`node evidence/verify-gate.mjs --readme`, and run the app tests: they fail if the app and the record differ.
