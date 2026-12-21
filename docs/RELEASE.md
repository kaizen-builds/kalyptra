# Release checklist (needs kaizen)

Production is untouched until kaizen approves. These are the steps that make the repository, the live site and the
preview say the same thing. Nothing here has been done yet.

## Why

- `main` and the production site still serve the earlier build.
- The production domain and the Vercel project still carry the old name, so preview links read
  `kalyptra-git-lattice-fix-…vercel.app`.
- `lattice-fix` holds the current site, app, README and proof page. `lattice-rename` adds the renamed contracts
  and waits on the redeploy records.

## Steps

1. **Redeploy records.** After the redeploy in [REDEPLOY.md](REDEPLOY.md), push the new records to `lattice-rename`.
   Then the app config, README tables and proof page are updated from them, and `node evidence/proof.mjs` is rerun.
2. **Merge.** `lattice-rename` into `lattice-fix`, then `lattice-fix` into `main` with a pull request kaizen approves.
3. **Domain.** In Vercel, add `lattice-vault.vercel.app` to the project (the domain chosen on 21 Dec 2026), and keep
   `kalyptra-app.vercel.app` redirecting to it so old links still work.
4. **Links.** Point every live-demo link at the new domain in one commit:

   ```sh
   git grep -l "kalyptra-app.vercel.app" | xargs sed -i "s#kalyptra-app.vercel.app#lattice-vault.vercel.app#g"
   ```

5. **Reown.** Add `lattice-vault.vercel.app` to the allowed domains of the Reown project, so the QR connect works there.
6. **Project name.** Optional: rename the Vercel project to `lattice`, so preview links read `lattice-git-…`.
7. **Check.** Open the live site, the README badges and `docs/PROOF.md` links, and run
   `node evidence/verify-gate.mjs`.
