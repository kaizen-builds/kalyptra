# Build report

Date: 17 Dec 2026. Environment: Node v24.22.1, npm 10.9.4, git 2.43.0.
Scope: GitHub-ready repo at `~/workspace/kalyptra-repo/`. Nothing was
pushed to GitHub, nothing deployed, production site untouched.

## What was built

- `contracts/` — Hardhat 3 + FHEVM 0.14 (based on
  `zama-ai/fhevm-hardhat-template`, BSC network added):
  `KalyptraVault.sol` (vault balances, payroll, claim links,
  proof-of-funds), interface-only `IERC7984.sol`, test-only
  `MockConfidentialToken.sol`, Ignition deploy module defaulting to the
  official cUSDCMock, `deployments/bsc-testnet.json`.
- `app/` — React 19 + Vite 8 + TypeScript + wagmi 3 + `@zama-fhe/react-sdk`
  3.9.2 (`bscTestnet` preset, `web()` relayer). Brand: pale mint `#eef5ef`,
  deep green `#1d4f35`, green `#2c774f`, Inter Tight / JetBrains Mono,
  green-halftone statue art reused from the existing site files
  (Discobolus balance, Atlas payroll, hand-letter send — no processed
  Hermes art existed — bust claims, scale/statue prove). Sample mode
  (labelled simulation, no fake tx hashes) + live BSC-testnet mode wiring
  mint → shield → permit/decrypt → send → vault deposit → payroll CSV →
  claim create/redeem → proof create/reveal → unshield. Vault panels state
  honestly when `VITE_KALYPTRA_VAULT_ADDRESS` is unset.
- Docs: `README.md` (judge-facing, submission checklist mapping the Zama track
  requirements + judging criteria to evidence), `docs/ARCHITECTURE.md`,
  `docs/CONFIDENTIALITY.md`, `docs/VIDEO_SCRIPT.md`, `docs/X_THREAD.md`,
  `SECURITY.md`, `LICENSE` (MIT), `.env.example`, `app/.env.example`,
  `.gitignore`, `.github/workflows/ci.yml`. Pre-build `research/` kept.

## Exact commands and results

```text
cd contracts && npm install        # added 158 packages
cd contracts && npm run compile    # Compiled 3 Solidity files, solc 0.8.27, cancun
cd contracts && npm test           # 18 passing (cleartext/mock FHEVM)
cd contracts && npm run build:ts   # tsc --noEmit, clean

cd app && npm install              # added 58 packages
cd app && npm test                 # 4 pass, 0 fail (CSV + base units)
cd app && npm run typecheck        # tsc --noEmit, clean
cd app && npm run build            # vite build OK (see bundle note)
```

Version pins resolved from npm/template on the day: `@fhevm/solidity`
0.14.9 (the `next` dist-tag; `latest` was still 0.13.4),
`@fhevm/hardhat-plugin-v3` 0.14.2, `@zama-fhe/sdk` + `@zama-fhe/react-sdk`
3.9.2, wagmi 3.7.1, viem 2.58.4. Lockfiles committed.

README/docs internal links checked programmatically: no broken links.
Secret scan over source/docs: no keys or mnemonics (only prose telling
people not to commit them).

## Honest limitations

- **KalyptraVault is not deployed.** Payroll/claim/prove live panels are
  fully wired but gated on `VITE_KALYPTRA_VAULT_ADDRESS`. Balance/send/
  shield/unshield work against the official cUSDCMock today. Deploy +
  the manual live gate in `docs/ARCHITECTURE.md` (with recorded tx hashes)
  is the critical path to submission.
- **Mock ≠ real protocol.** Contract tests run on the cleartext FHEVM
  stack with a faithful-semantics mock token. Input proofs, coprocessor
  and KMS behaviour on BSC testnet are unproven until the live gate runs.
- **App bundle is heavy** (~1.2 MB main chunk + multi-MB Zama WASM worker
  chunks, gzip ~335 KB + ~1.3 MB). Expected for client-side FHE; code
  splitting the live mode is a worthwhile pre-demo optimisation.
- Payroll batch cap is a conservative 20 (HCU-bound, unbenchmarked).
- Claim funding confirmation requires decrypting the claim amount after
  creation (UI copy says so); there is no claim-amount reveal helper yet.
- OpenZeppelin confidential-contracts compile spike deferred by design
  (interface-only); revisit before any own-wrapper/in-token-proof work.

## Remaining for submission (in order)

1. Deploy vault to BSC testnet, verify on BscScan, record address + tx in
   `contracts/deployments/bsc-testnet.json`, README and app env.
2. Run the 8-step live gate; fix whatever the real protocol disagrees with.
3. Host the app demo; check sample walkthrough < 2 minutes.
4. Record 3-minute video (`docs/VIDEO_SCRIPT.md`), publish X thread
   (`docs/X_THREAD.md`), push repo to GitHub, re-check every link.
