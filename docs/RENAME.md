# Renaming to Lattice

The repository is renamed: `kaizen-builds/lattice`, done 21 Dec 2026, and every link in the repo points at the new
name. GitHub redirects the old URL. The domain is the step left.

The Solidity files and the contracts on chain keep the names they were verified under, so the source still matches
the deployed code byte for byte.

## 2. Domain: `kalyptra-app.vercel.app` to a Lattice name

1. Pick the name. Options: a free `*.vercel.app` name such as `lattice-vaults.vercel.app` (rename the Vercel project or
   add it as a project domain, if it is free), or a custom domain.
2. Add it to the production project and check it serves the same build as `kalyptra-app.vercel.app`.
3. Keep `kalyptra-app.vercel.app` working and redirect it to the new name in `vercel.json`, the same way
   `kalyptra-orcin.vercel.app` is redirected today, so links already shared (the README, evidence records,
   receipts) still open.
4. Update the canonical and `og:url` tags in `landing/index.html` and `app/index.html`, and the app links in
   README.md, docs/SUBMISSION.md, docs/X_THREAD.md and docs/EVIDENCE.md. `app/test/ids.test.ts` uses the old host in
   two test links; either host passes, so it can stay.
5. Production deploys need kaizen's approval. Do this step together with that deploy.

## What stays

- Contract names, addresses and every transaction in `contracts/deployments/`.
- `evidence/` scripts and records, which point at chain data, not at the domain.
