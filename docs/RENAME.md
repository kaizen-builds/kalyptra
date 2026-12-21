# Renaming to Lattice

The repository is renamed: `kaizen-builds/lattice`, done 21 Dec 2026. GitHub redirects the old URL.

The contracts are renamed too (`LatticeYieldGate`, `LatticePayments`) and were redeployed on 21 Dec 2026 under those
names. Both are exact Sourcify matches. The earlier deployments are retired and appear only as labelled history.

## Domain, still open

`lattice-vault.vercel.app` belongs to an unrelated project, so it is not ours to use. Until kaizen picks a free name
and promotes production, the only link to share is the preview alias:
https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/

The steps for the domain are in [RELEASE.md](RELEASE.md).

## What stays

- Every transaction in `contracts/deployments/`, including the labelled history of the earlier gate.
- `evidence/` scripts and records, which point at chain data, not at the domain.
