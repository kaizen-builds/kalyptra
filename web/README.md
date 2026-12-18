# web/

How the live site at <https://kalyptra-app.vercel.app> is put together.

| Path on the site | Served from | Notes |
|---|---|---|
| `/` | [`landing/index.html`](../landing/index.html) | The landing page. |
| `/app`, `/app/send`, `/app/payroll`, `/app/prove`, … | [`app.html`](app.html) | Loads the production app bundle, then the theme layer below. |

## Files

- **`k7.css`**: the app theme. It uses the same look as the landing page: paper background, DM Serif Display for titles and balances, Inter for text, square black buttons, Kalyptra green and Zama yellow. Styling only, with no change to wallet or FHE logic.
- **`k7.js`**: adds the "Powered by ZAMA" lockup next to the logo and keeps it there when React redraws the header.
- **`app.html`**: the app entry page. It loads the fonts, the bundle and the theme layers in order, with `k7` last.
- **`vercel.json`**: routing. Static files are served first, and every other path that isn't an asset falls back to `app.html`, so the app's client-side routes work on reload.

The compiled bundle (`assets/`) and the earlier `k5*` layers are deployed as prebuilt files and aren't stored here. The hosted bundle is a separate build from [`app/`](../app): it uses RainbowKit for wallets, while `app/` uses wagmi's injected connector. Bringing its source into this repo is an open task.
