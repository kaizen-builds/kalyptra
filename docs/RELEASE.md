# Release record

## 21 Dec 2026: Lattice goes live

Approved in the project chat on 21 Dec 2026.

| | State |
|---|---|
| Live site | https://lattice-vaults.vercel.app, production, built from `main` |
| `main` | Fast-forwarded to the `lattice-fix` line: the 21 Dec redeploy records, app, site, README and proof page |
| `kalyptra-app.vercel.app` | Still on the project, serving the same production build |
| Previews | Behind Vercel Authentication. Production domains are public |
| Reown | Project id `b682…dd5b`. The live host must be on the project's allowed domains for the QR connect |

## Checks after a release

1. Open the live site and the app, and check the build stamp in the footer matches `main`.
2. Press Connect without a browser wallet: the Reown QR should draw within a few seconds.
3. Open the README links and `docs/PROOF.md`, and run `node evidence/verify-gate.mjs`.
