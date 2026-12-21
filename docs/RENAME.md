# Renaming to Lattice

The repository is renamed: `kaizen-builds/lattice`, done 21 Dec 2026. GitHub redirects the old URL.

The contracts are renamed too (`LatticeYieldGate`, `LatticePayments`) and were redeployed on 21 Dec 2026 under those
names. Both are exact Sourcify matches. The earlier deployments are retired and appear only as labelled history.

## Domain

Lattice is live at https://lattice-vaults.vercel.app, from `main`, since 21 Dec 2026. `kalyptra-app.vercel.app` stays
on the same project and serves the same build, so links shared before the rename still open.
`lattice-vault.vercel.app` (no s) belongs to an unrelated project and is not ours.

## What stays

- Every transaction in `contracts/deployments/`, including the labelled history of the earlier gate.
- `evidence/` scripts and records, which point at chain data, not at the domain.
