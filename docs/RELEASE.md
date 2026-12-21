# Release proposal (needs kaizen)

Production and `main` are untouched. Nothing below is done until kaizen approves it.

## Where things stand, 21 Dec 2026

| | State |
|---|---|
| `lattice-fix` | The current site, app, README and proof page, on the 21 Dec redeploy. CI green. This is the line to merge |
| `lattice-rename` | Same commit as `lattice-fix` |
| `lattice-records` | The redeploy records alone. Already inside `lattice-fix`; do not merge it on its own |
| `main` and production | The earlier build: old name and the retired gate `0x4da3…1b7e` |
| Preview | https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/ (behind Vercel Authentication; see step 2) |
| Reown | Project id `b682…dd5b`, preview host allowlisted |

## Steps

1. **Merge.** Open a pull request from `lattice-fix` into `main` and let kaizen review it.
2. **Access.** The project has Vercel Authentication on for every deployment except custom domains, so judges cannot
   open the preview without a Vercel login. Either promote production (step 3) or let kaizen decide on a share link
   or a protection change.
3. **Promote.** Deploy `main` to production once merged.
4. **Domain.** `lattice-vault.vercel.app` is taken by an unrelated project. Pick a name Vercel reports as free when
   adding it to the project, for example `lattice-fhe-vaults.vercel.app` or `lattice-bnb-vaults.vercel.app`, or a
   custom domain. Keep `kalyptra-app.vercel.app` serving or redirecting so links already shared still open.
5. **Links.** After the merge and the domain, point the live links at the new domain and the GitHub links back at
   `main` in one commit:

   ```sh
   git grep -l "kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app" | xargs sed -i "s#kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app#NEW-DOMAIN#g"
   git grep -l "kaizen-builds/lattice/blob/lattice-fix\|kaizen-builds/lattice/tree/lattice-fix" | xargs sed -i "s#lattice/blob/lattice-fix#lattice/blob/main#g; s#lattice/tree/lattice-fix#lattice#g"
   ```

6. **Reown.** Add the new domain to the Reown project's allowed domains, or the QR connect will not work there.
7. **Check.** Open the live site, the README links and `docs/PROOF.md`, and run `node evidence/verify-gate.mjs`.
