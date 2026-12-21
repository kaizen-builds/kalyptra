# Renaming the repo and the domain to Lattice

Prepared, not done. Both steps reach past the preview, so they wait for the team's yes. Nothing below touches the
deployed contracts: `KalyptraYieldGate` and `KalyptraVault` keep their names on chain, and the README says so.

## 1. Repository: `kaizen-builds/kalyptra` to `kaizen-builds/lattice`

1. GitHub, repo Settings, General, Repository name: `lattice`. GitHub redirects the old URL, clones and badges keep
   working.
2. Vercel follows a GitHub rename on its own. Check the project's Git settings show `kaizen-builds/lattice`.
3. Replace the old repo URL in the files that link to it (one commit, after the rename):

   | File | Links |
   |---|---|
   | README.md | 4 |
   | landing/index.html | 4 |
   | app/src/components/Vaults.tsx (`REPO`) | 1 |
   | docs/verify.md, docs/SUBMISSION.md, docs/X_THREAD.md | 1 each |

   `grep -rn "kaizen-builds/kalyptra" --exclude-dir=node_modules .` lists them.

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
