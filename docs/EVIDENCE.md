# Evidence

Every claim on this page has a label and a way to check it.

- **LIVE**: re-checked against BSC testnet by a script in this repository. No keys and no gas are needed.
- **RECORDED**: happened on BSC testnet on the date shown, and the transaction is linked. Not re-run since.
- **TEST**: checked by the contract or app tests in CI, on Zama's cleartext FHEVM. Not on chain.
- **MOCK**: Sample mode in the app. Local numbers, nothing on chain. Labelled in the app.
- **PLANNED**: not built or not measured yet. Said plainly.

Why the confidentiality is necessary: a deposit into a lending market or vault on a public chain publishes the
amount to every reader, for good, tied to the depositor's address. Earning without that exposure can't be done
unless the amounts are encrypted. Every hash below is also listed in one place in [PROOF.md](PROOF.md).

## What is live, mocked or planned

| Part | Status | How to check |
|---|---|---|
| Yield gate: deployed, 4 vaults, terms equal the record | **LIVE** | `node evidence/verify-gate.mjs` (53 checks, Venus included) |
| Yield gate: deposits, refusals (`NotEligible`, `Locked`, `NoPosition`), exit after the lock | **LIVE** (2 refusals replayed today), **RECORDED** (20 Dec run) | verify-gate.mjs; [README](../README.md#the-vault-run-20-dec-2026) |
| Yield gate: decrypted position, auditor read, curator reserve read | **RECORDED**, **TEST** | the README run table; `cd contracts && npm test` |
| Venus vUSDT on testnet: supply and redeem of plain USDT (planned route, not connected) | **RECORDED** 21 Dec, re-checked **LIVE** | verify-gate.mjs; [STRATEGIES.md](STRATEGIES.md#venus-on-testnet-checked) |
| Yield gate: strategies and APY | **MOCK** | Nothing is invested; APY is simulated and paid from curator reserves |
| In the app with a browser wallet: mint, shield, encrypted deposit, NotEligible and Locked refusals, decrypted position, desktop and 390 px | **RECORDED** 21 Dec 2026 | [README](../README.md#in-the-app-with-a-browser-wallet-21-dec-2026) |
| In the app: exit after the lock, auditor view | **PLANNED** | The lock ends 22 Dec; the auditor key is held by the team |
| Private balance, private send, add funds, cash out | **LIVE** | `node evidence/verify.mjs` (55 checks) |
| Vault: move in, take out | **LIVE** (move in), **TEST** (take out) | verify.mjs; `cd contracts && npm test` |
| Payroll, one run per pay period | **LIVE** | verify.mjs; the refusal log below |
| Claim links: create, claim, take back after expiry | **LIVE** (create, claim), **TEST** (take back) | verify.mjs; contract tests |
| Proof of funds: create, reveal with KMS signatures | **LIVE** | verify.mjs |
| Who may decrypt each amount (ACL) | **LIVE** | `cd app && node scripts/probe.mjs` |
| Refusals: replay, unauthorised, stranger decrypt | **LIVE** | probe.mjs |
| Refusals: expired, wrong chain, insufficient funds | **TEST** | contract tests (named below) |
| Sample mode (no wallet) | **MOCK** | [app/?sample=1](https://kalyptra-app.vercel.app/app/?sample=1) |
| No plaintext amount in URL, storage, console or requests (Sample mode) | **TEST** (browser) | `node evidence/sidechannels.mjs` |
| The same, in Live mode with a real wallet | **PLANNED** | Needs a funded wallet in a browser |
| A fresh wallet doing the whole loop in the browser, timed | **PLANNED** | See [Fresh wallet](#fresh-wallet-flow-under-3-minutes) |
| 20-person payroll: gas and HCU | **PLANNED** | Only a 2-person run is measured |
| BNB Chain mainnet | **PLANNED** | Zama mainnet on chain 56 is not live yet |
| Demo walkthrough, Sample mode, silent with captions, 61 s | **RECORDED** 21 Dec 2026 | [video/lattice-walkthrough.mp4](video/lattice-walkthrough.mp4) |
| Narrated demo video with a real wallet, X thread | **PLANNED** | Drafts: [VIDEO_SCRIPT.md](VIDEO_SCRIPT.md), [X_THREAD.md](X_THREAD.md) |

## Payroll, on chain (RECORDED 18 Dec 2026, re-checked LIVE)

One run paid two people from the employer's vault. Anyone can see who was paid and when. Nobody can see how much.

| | Value | Who can see it |
|---|---|---|
| Transaction | [`0x9d2d…9e17`](https://testnet.bscscan.com/tx/0x9d2dc8efa3b501d9e374ec8149f6a372cf3bd8b7ce22eb412b24d05d62ea9e17) | Everyone |
| Employer | [`0x830B…16a6`](https://testnet.bscscan.com/address/0x830B33460dFBa6105A1753a5B7B8bD5DF39216a6) | Everyone |
| Recipients | [`0xe742…e20E`](https://testnet.bscscan.com/address/0xe742EAbadcC8F343644a1a8253BDE0dad916e20E), [`0x5c97…2c3e`](https://testnet.bscscan.com/address/0x5c97F8bAB14276D7a4291212664a0AbaE5842c3e) | Everyone |
| Run id | `0xfc42…70bf`, accepted once | Everyone |
| Amounts | 100 and 150 cUSDC | Each recipient their own line. Not in the calldata or logs: verify.mjs searches for them |
| Funded from | 600 cUSDC moved into the vault ([`0x18e7…2cc5`](https://testnet.bscscan.com/tx/0x18e71f373e67d91a398b691d887aebc4bd73b9e66314154cc94c33393ffd2cc5)) | The employer only |
| Gas | 1,483,230 | Everyone |
| Same run sent again | Refused: `PayrollRunAlreadyUsed` | probe.mjs, below |

Each recipient decrypted their own balance with their own wallet's permit: B read 125 (25 from a send plus 100 of
pay), C read 150.

## Who can decrypt each amount (LIVE)

`app/scripts/probe.mjs` reads Zama's ACL contract
([`0x9Ada…ac36`](https://testnet.bscscan.com/address/0x9Adac873Ae2f737AF011f0778305Cff0B220ac36)) for every
encrypted amount from the 18 Dec run. "Stranger" is a new random wallet made by the script each time.

<!-- probe:start (from evidence/probe.json, 2026-12-20) -->
| Encrypted amount | Employer | B | C | Stranger | Vault | cUSDC | Public |
|---|---|---|---|---|---|---|---|
| Private send, 25 (employer to B) | **yes** | **yes** | no | no | no | **yes** | no |
| Payroll line to B (as moved) | no | **yes** | no | no | **yes** | **yes** | no |
| Payroll line to C (as moved) | no | no | **yes** | no | **yes** | **yes** | no |
| Claim link, 50, paid to B | no | **yes** | no | no | **yes** | **yes** | no |
| Proof #0 answer (yes/no) | **yes** | no | no | no | **yes** | no | **yes** |
| Employer's vault balance now | **yes** | no | no | no | **yes** | no | no |
| Private balance of employer now | **yes** | no | no | no | no | **yes** | no |
| Private balance of B now | no | **yes** | no | no | no | **yes** | no |
| Private balance of C now | no | no | **yes** | no | no | **yes** | no |
<!-- probe:end -->

How to read it:

- **The stranger is allowed on 0 of 9 amounts.** The only public value is the proof's one yes/no bit.
- **Vault and cUSDC are contracts.** They need the grant to compute on the amount. A contract cannot get
  plaintext on its own: a user decryption needs a wallet that is also on the list to sign a permit.
- **The employer is not on the "as moved" payroll handles.** Those are the token's copies of each line. The
  employer holds a separate grant on each line as the vault computed it (`FHE.allow(pay, employer)` in
  `runPayroll`), and checks the run by decrypting their own vault balance.
- **Grants are permanent.** The ACL has no revoke. Whoever is on a row can read that amount for good. This is
  why a payroll line is granted to its own recipient only, never to the other employees.

## Refusal log

### LIVE: against the deployed vault, re-run by probe.mjs

Each attempt replays a real transaction's exact calldata, or a crafted call, as an `eth_call` from the named
wallet. Nothing is sent, nothing is spent. The last row is a real request to Zama's relayer.

<!-- refusals:start (from evidence/probe.json, 2026-12-20) -->
| Kind | Attempt | Result |
|---|---|---|
| Replay | Employer re-sends the same payroll run | `PayrollRunAlreadyUsed` |
| Replay | B re-sends the same claim | `ClaimAlreadySettled` |
| Replay | Employer re-sends the proof reveal | `ProofAlreadyRevealed` |
| Unauthorised | Stranger re-sends the employer's payroll run | `InvalidSigner` (Zama InputVerifier: the encrypted input is bound to the employer) |
| Unauthorised | Stranger re-sends the employer's encrypted deposit | `InvalidSigner` |
| Unauthorised | Stranger re-sends B's claim | `ClaimAlreadySettled` |
| Unauthorised | Stranger tries to take back the employer's claim link | `NotClaimFunder` |
| Unauthorised | Stranger claims with a made-up secret | `ClaimNotFound` |
| Out of bounds | A proof that locks for 1 second (minimum 60) | `BadProofLock` |
| Stranger decrypt | Stranger asks Zama's KMS to decrypt B's payroll line | Relayer: "Account 0x0509…4444 is not entitled to decrypt encrypted value 0x93a1…0500" |
<!-- refusals:end -->

**10 of 10 refused.** Run it: `cd app && npm install && node scripts/probe.mjs` (add `NODE_USE_ENV_PROXY=1`
behind a proxy). It exits 1 if any attempt is accepted.

### TEST: cases that need time to pass, another chain or an empty balance

| Kind | What happens | Test in `contracts/test/LatticePayments.ts` |
|---|---|---|
| Expired | Claiming after expiry reverts `ClaimExpired`. The sender can take it back once, then never again | "claim: expiry blocks redemption and unlocks funder refund exactly once" |
| Wrong chain | A claim signature made for chain 56 or 97, or for another vault, reverts `BadClaimSignature`. The signature covers the claim id, the claimer, `block.chainid` and the vault address | "claim: ephemeral signature stops a front-runner and a wrong-chain signature" |
| Wrong wallet | A link locked to one wallet refuses every other wallet | "claim: bound claimant redeems once; replay and wrong claimant revert" |
| Insufficient funds | FHE cannot revert on an encrypted value. A payroll line the vault can't cover pays exactly 0, never part. Take-out is all or nothing | "payroll: underfunded run pays later lines zero, not a silent partial", "withdraw: all-or-nothing, never a silent partial" |
| Locked | While a proof is live, take-out and payroll revert `VaultLocked` | "proof: lock blocks withdraw and payroll until expiry" |
| Forged answer | A proof reveal with a made-up yes/no fails the KMS signature check | "proof: reveal records the KMS-signed bit and rejects a forged outcome" |
| Stranger decrypt | A third party cannot decrypt someone's vault balance | "ACL: a third party cannot decrypt someone else's vault balance" |

In Sample mode the Claim links page lets you try the claim refusals yourself (twice, wrong wallet, after expiry,
early take-back). It is **MOCK**: the error names match the contract, but nothing touches the chain.

## No plaintext side channels

`evidence/sidechannels.mjs` walks Sample mode with odd amounts (4,321.77 and 987.65), switches to Live, then
searches every place an amount could leak.

| Place | Result (20 Dec 2026) |
|---|---|
| URL, page title, cookies | No amount |
| localStorage | One key, `wagmi.store` (wallet connection state). No amount |
| sessionStorage, IndexedDB | Empty |
| Console | 0 messages |
| Network requests | 7, to the site and Google Fonts. No amount in any URL or body |

From reading the code, not yet checked in a browser with a funded wallet (**PLANNED**): in Live mode, amounts
leave the browser only as encrypted handles. Decrypted values live in memory and are gone on reload. Zama's SDK
keeps its key pair and your signed permit in IndexedDB, not amounts. A claim link's secret sits after the `#`,
which browsers never send to a server. The app has no analytics and no backend.

## Fresh wallet flow, under 3 minutes

**RECORDED:** three wallets with no history ran the whole loop on 18 Dec with
[`app/scripts/live-run.mjs`](../app/scripts/live-run.mjs). From the first mint to cash out took **2 min 3 s** of
chain time (`verify.mjs` measures it from block timestamps).

| # | Step | Transaction | Gas |
|---|---|---|---:|
| 1 | Get 1,000 test USDC | [`0xf795…2dca`](https://testnet.bscscan.com/tx/0xf7952f33a0ec56593d9684297aa9256f3f5e6f3e9cd2312bb64e33aa55802dca) | 52,575 |
| 2 | Add to private balance | [`0x11ac…17e0`](https://testnet.bscscan.com/tx/0x11acb50365c7f7b3b89126f1c8b3f10a77afca33e6f9eb23eafd7366b24717e0) | 374,961 |
| 3 | Private send of 25 | [`0x466d…cabd`](https://testnet.bscscan.com/tx/0x466d745696aa649f89d497874762178f0173901100a5d388ca4923472299cabd) | 581,914 |
| 4 | Allow the vault for 10 minutes | [`0x9915…7473`](https://testnet.bscscan.com/tx/0x99156d87c35ad02604abce70ea6a270e68a7f6e4085d064b4df70f185d0b7473) | 51,210 |
| 5 | Move 600 into the vault | [`0x18e7…2cc5`](https://testnet.bscscan.com/tx/0x18e71f373e67d91a398b691d887aebc4bd73b9e66314154cc94c33393ffd2cc5) | 690,471 |
| 6 | Payroll, 2 people | [`0x9d2d…9e17`](https://testnet.bscscan.com/tx/0x9d2dc8efa3b501d9e374ec8149f6a372cf3bd8b7ce22eb412b24d05d62ea9e17) | 1,483,230 |
| 7 | Claim link of 50, then claimed | [`0x057c…429d`](https://testnet.bscscan.com/tx/0x057cf07662eeeaa9cbb5a3f6265679f3e7f3de4cbfabe4629ea528c254a6429d) · [`0x58de…a393`](https://testnet.bscscan.com/tx/0x58de468dcc1612d07a33c50c558a20c1510e2511fd695b0fa52d2a7e4c60a393) | 1,091,020 · 459,133 |
| 8 | Proof of at least 300, revealed YES | [`0x47aa…1a80`](https://testnet.bscscan.com/tx/0x47aaf2172d7ae86dc1955850cfcb2f7d4d690effc63cac55879c62a2680a1a80) · [`0x467d…a5e6`](https://testnet.bscscan.com/tx/0x467df6a8b4dd4656f2d9d5345574acde2f152cc669dd2fdd21be59780e5aa653) | 297,913 · 391,345 |
| 9 | Cash out 10 | [`0xc7cb…1497`](https://testnet.bscscan.com/tx/0xc7cb7275cbf5279b109a7901ac8a5c9acc37b41353f908fcb563bbcedd4e1497) | 415,594 |

**For a judge with a new wallet in the browser** (**PLANNED** to time on video; the steps are the app's buttons):

1. Add BSC testnet (chain 97) to the wallet and get tBNB from the
   [BNB Chain faucet](https://www.bnbchain.org/en/testnet-faucet). About 0.01 tBNB covers the loop.
2. Open the [app](https://kalyptra-app.vercel.app/app/), connect, press **Get test USDC**, then **Add**.
3. **Reveal** your private balance (one signature, no gas). **Send** 25 to any address.
4. **Prove funds**: move 100 into the vault, make a proof of at least 50, **Reveal the answer**.
5. Open any of your transactions on BscScan. The addresses are there. The amounts are not.

No step needs a Lattice account, an API key or a server.

## Mainnet readiness

| Item | State | Where |
|---|---|---|
| Deploy script | Hardhat Ignition module; `live-run.mjs` deploys a fresh vault and runs the loop | `contracts/ignition/modules/LatticePayments.ts` |
| Verified source | Sourcify exact match, creation and runtime (**LIVE**). BscScan verification not done | [Sourcify](https://sourcify.dev/server/v2/contract/97/0x2f1456db5efacefbd4977c031dd919df8b0e0e27) |
| Tests | 18 contract tests, 43 app tests, 93% vault line coverage, Slither in CI | [SLITHER.md](SLITHER.md) |
| Gas | Every step measured on testnet (table above). 2-person payroll: 1,483,230 | verify.mjs |
| HCU (Zama's per-transaction FHE budget) | **Not measured.** The payroll cap of 20 lines is not yet checked against it | [PRODUCTION.md](PRODUCTION.md) item 6 |
| Pause | **None, by design.** The vault has no owner, so nobody can freeze or move users' money. The cUSDC token's owner can pause the token itself | [CONFIDENTIALITY.md](CONFIDENTIALITY.md) |
| Escape | Users always get out by themselves: take out of the vault at any time (unless their own proof locks it, at most 30 days), take back an unclaimed link after expiry (at most 365 days) | `withdraw`, `refundClaim` |
| KMS trust | Decryption needs Zama's threshold KMS. No single node can decrypt. Enough KMS nodes colluding, past the threshold, could | [CONFIDENTIALITY.md](CONFIDENTIALITY.md) |
| Relayer trust | The relayer carries encrypted inputs and decryption requests. It never sees plaintext. If it is down, no new encrypted action or decryption works; funds stay safe and on chain | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Audit | **Not done** | [PRODUCTION.md](PRODUCTION.md) |

An owner pause would add an admin who could freeze everyone's money. Lattice leaves it out on purpose. Adding
one is a v2 decision that needs a redeploy and a new run, and it is not made here.
