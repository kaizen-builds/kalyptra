# site-wire

Connects the live Kalyptra site to the real contracts on BSC testnet.

- `public/k6.js` routes each app call: the sample account stays on the built-in demo, a connected wallet goes to `src/wire.js`.
- `public/k6a.js` loads the site bundle and hands it the router and the wallet connection.
- `src/wire.js` does the real work with `@zama-fhe/sdk` 3.9.2: wrap and unwrap USDC, private send, claim links, payroll and the "holds at least" proof, against KalyptraVault `0x436Da1D1857A6235C374E41f5F97245fA61aDc76` and cUSDCMock `0xbD875FBC6048461f703691793049Da082CeF9e78`.
- `node build.mjs` bundles `src/wire.js` into `public/k6/` (the encryption library is about 6 MB, loaded only when a wallet acts).

Testnet only: wrapping mints the missing test USDC from the public USDCMock faucet first.
