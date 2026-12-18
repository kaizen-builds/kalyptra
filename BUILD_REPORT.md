# Build report

Status as of **18 Dec 2026**. Every line says how it is known:
**CI** (checked automatically on GitHub), **recorded** (written down from a
testnet run, not re-checked since), or **unverified**.

## What exists

| Part | Where | Status |
|---|---|---|
| KalyptraVault contract: vault balances, payroll, claim links, proof-of-funds | `contracts/contracts/KalyptraVault.sol` | 18 tests pass in mock FHEVM mode (**CI**) |
| Deployment on BNB Smart Chain testnet (97) | `0x2f1456db5efacefbd4977c031dd919df8b0e0e27` | Deploy tx and a 12-step run on 18 Dec (**recorded** in `contracts/deployments/bsc-testnet.json`) |
| Contract source verified on BscScan | — | Not done (**unverified**) |
| Web app (React, wagmi, `@zama-fhe/react-sdk` 3.9.2), served at `/app` | `app/` | Typecheck, 21 unit tests and build pass (**CI**) |
| Website (landing at `/`, app at `/app/`) | `landing/`, `scripts/build-site.sh`, `vercel.json` | Live at https://kalyptra-app.vercel.app, built from this repo |
| A full run through the live website with a real wallet | — | **Unverified** until the demo recording |

## Checked against Zama's official sources (18 Dec)

- cUSDCMock `0xbD87…9e78` and its underlying USDCMock `0xF468…24DC` are
  listed in Zama's [protocol registry](https://github.com/zama-ai/protocol-registry).
- The Zama protocol addresses on chain 97 match `@fhevm/solidity` 0.14.9
  (`ZamaConfig.sol`) and the registry.
- The official wrapper grants the caller access to the amount it moved,
  which the vault relies on, and moves the full amount or 0 (never a
  partial amount). See docs/ARCHITECTURE.md.
- `FHE.checkSignatures(handles, abi.encode(value), proof)`, as used by
  `revealProof`, matches the library and Zama's own wrapper.
- Not checked: which wrapper version is deployed on chain 97, and whether
  it has observers (docs/CONFIDENTIALITY.md, "Token owner powers").

## Known limits

- Testnet only, unaudited, mock tokens.
- Vault withdraw and claim refund exist in the contract but have no button
  in the app.
- Pressing "Pay N people" twice pays twice (a new run id per click).
- The payroll cap of 20 people per run has not been measured against
  Zama's per-transaction compute limit; the recorded run paid 2.

## History

The first version of this report (17 Dec, before deployment) described the
repo as not yet deployed or pushed. That is no longer true; see the git
history for the original text.
