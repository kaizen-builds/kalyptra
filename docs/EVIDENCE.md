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
| Yield gate: deposits, refusals (`NotEligible`, `Locked`, `NoPosition`), exit after the lock | **LIVE** (2 refusals replayed today), **RECORDED** (21 Dec run) | verify-gate.mjs; [README](../README.md#the-vault-run-20-dec-2026) |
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
| Refusals: replay, unauthorised, stranger decrypt | **RECORDED** 20 Dec, earlier payments contract | probe.mjs |
| Refusals: expired, wrong chain, insufficient funds | **TEST** | contract tests (named below) |
| Sample mode (no wallet) | **MOCK** | [app/?sample=1](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/?sample=1) |
| No plaintext amount in URL, storage, console or requests (Sample mode) | **TEST** (browser) | `node evidence/sidechannels.mjs` |
| The same, in Live mode with a real wallet | **PLANNED** | Needs a funded wallet in a browser |
| A fresh wallet doing the whole loop in the browser, timed | **PLANNED** | See [Fresh wallet](#fresh-wallet-flow-under-3-minutes) |
| 20-person payroll: gas and HCU | **PLANNED** | Only a 2-person run is measured |
| BNB Chain mainnet | **PLANNED** | Zama mainnet on chain 56 is not live yet |
| Demo walkthrough, Sample mode, silent with captions, 61 s | **RECORDED** 21 Dec 2026 | [video/lattice-walkthrough.mp4](video/lattice-walkthrough.mp4) |

## Payroll, on chain (RECORDED 21 Dec 2026)

One run paid two people from the employer's vault. Anyone can see who was paid and when. Nobody can see how much.

| | Value | Who can see it |
|---|---|---|
| Transaction | [`0xc5bc…e3d7`](https://testnet.bscscan.com/tx/0xc5bc188c2570c6cba5cd5b0bb43dd26c7e3e6f16a6ca83d93bb205a827ede3d7) | Everyone |
| Employer | [`0xcF5B…EF9A`](https://testnet.bscscan.com/address/0xcF5B17894160Dd4302ade1159dE75A3a3705EF9A) | Everyone |
| Recipients | [`0xB654…eE05`](https://testnet.bscscan.com/address/0xB654dE433Cb176293A9c0bFA5D2A7Cb61959eE05), [`0xeCc6…3f2E`](https://testnet.bscscan.com/address/0xeCc6e39f32cbCaAAF5B69fee7087a6fe49063f2E) | Everyone |
| Run id | `0x4372…7ce4`, accepted once | Everyone |
| Amounts | 100 and 150 cUSDC | Each recipient their own line. Not in the calldata or logs: verify.mjs searches for them |
| Funded from | 600 cUSDC moved into the vault ([`0x1f80…e606`](https://testnet.bscscan.com/tx/0x1f80caa6b718bf68ef002978021fcc4672fc524082f090db29b119be5daae606)) | The employer only |
| Same run sent again | Refused: `PayrollRunAlreadyUsed` | probe.mjs, below |

Each recipient decrypted their own balance with their own wallet's permit: B read 3,124.8 (3,024.8 it already held,
plus 100 of pay), C read 150.

## Who can decrypt each amount (LIVE)

`app/scripts/probe.mjs` reads Zama's ACL contract
([`0x9Ada…ac36`](https://testnet.bscscan.com/address/0x9Adac873Ae2f737AF011f0778305Cff0B220ac36)) for every
encrypted amount from the 18 Dec run, on the earlier payments contract (retired 21 Dec; this probe is not yet rerun
against the new one). "Stranger" is a new random wallet made by the script each time.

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

### RECORDED 20 Dec: against the earlier payments contract, by probe.mjs (not yet rerun on the 21 Dec contract)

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

**RECORDED:** the whole loop ran on 21 Dec with [`app/scripts/live-run.mjs`](../app/scripts/live-run.mjs).
`verify.mjs` measures the chain time from block timestamps and the gas from the receipts
([PAYMENTS.md, measured](PAYMENTS.md)).

| # | Step | Transaction |
|---|---|---|
| 1 | Get 1,000 test USDC | [`0xef61…0b42`](https://testnet.bscscan.com/tx/0xef61b4dd182d18c894a08e46d0c11d9b4b0cbe91021302c6739d0e53e7340b42) |
| 2 | Add to private balance | [`0xacc1…32d5`](https://testnet.bscscan.com/tx/0xacc19b9bfccdd6835aa672c4e24190fddf85b8674defef36d945e303332f32d5) |
| 3 | Private send of 25 | [`0xd6b2…f9f1`](https://testnet.bscscan.com/tx/0xd6b2b4fbd54e6a488d53f775132479da94905194156650fefa3cd3536ae6f9f1) |
| 4 | Allow the vault for 10 minutes | [`0x1419…ae93`](https://testnet.bscscan.com/tx/0x1419de7c02cb96295b9647406d00ae65197096f6d300005866a03d076a01ae93) |
| 5 | Move 600 into the vault | [`0x1f80…e606`](https://testnet.bscscan.com/tx/0x1f80caa6b718bf68ef002978021fcc4672fc524082f090db29b119be5daae606) |
| 6 | Payroll, 2 people | [`0xc5bc…e3d7`](https://testnet.bscscan.com/tx/0xc5bc188c2570c6cba5cd5b0bb43dd26c7e3e6f16a6ca83d93bb205a827ede3d7) |
| 7 | Claim link of 50, then claimed | [`0x8903…ab90`](https://testnet.bscscan.com/tx/0x89031d30ea22528cb1d109f8ef84dc03d5d1e77b5ed3cf7c6a08ec860bfaab90) · [`0xb435…c063`](https://testnet.bscscan.com/tx/0xb4354f1f2892e5596d340f5c42b81ae4a0d570f9713bb3952d044eb67f80c063) |
| 8 | Proof of at least 300, revealed YES | [`0xb860…efc2`](https://testnet.bscscan.com/tx/0xb860fc77ede1b4d9bff225b947d71ff05a2dafa3992fb8fb453dac5d442cefc2) · [`0xed9f…6629`](https://testnet.bscscan.com/tx/0xed9f146756721ed1046c2315823ac4564486e006cefc41043d6789ac95f56629) |
| 9 | Cash out 10 | [`0x5ce1…b2c6`](https://testnet.bscscan.com/tx/0x5ce122843e9217a06bc85453132d32694779c0594c79257aef3d3f43f4fcb2c6) |

**For a judge with a new wallet in the browser** (the steps are the app's buttons):

1. Add BSC testnet (chain 97) to the wallet and get tBNB from the
   [BNB Chain faucet](https://www.bnbchain.org/en/testnet-faucet). About 0.01 tBNB covers the loop.
2. Open the [app](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/), connect, press **Get test USDC**, then **Add**.
3. **Reveal** your private balance (one signature, no gas). **Send** 25 to any address.
4. **Prove funds**: move 100 into the vault, make a proof of at least 50, **Reveal the answer**.
5. Open any of your transactions on BscScan. The addresses are there. The amounts are not.

No step needs a Lattice account, an API key or a server.

## Mainnet readiness

| Item | State | Where |
|---|---|---|
| Deploy script | Hardhat Ignition module; `live-run.mjs` deploys a fresh vault and runs the loop | `contracts/ignition/modules/LatticePayments.ts` |
| Verified source | Sourcify exact match, creation and runtime (**LIVE**) | [Sourcify](https://sourcify.dev/server/v2/contract/97/0x2ac578858e69881ed4114cfbb68521295ac91230) |
| Tests | 29 contract tests (11 for the vault contract, 18 for payments), 87 app tests, 93% line coverage on the payments contract, Slither in CI | [SLITHER.md](SLITHER.md) |
| Gas | Every step measured on testnet (table above). 2-person payroll: 1,483,230 | verify.mjs |
| HCU (Zama's per-transaction FHE budget) | **Not measured.** The payroll cap of 20 lines is not yet checked against it | [PRODUCTION.md](PRODUCTION.md) item 6 |
| Pause | **None, by design.** The vault has no owner, so nobody can freeze or move users' money. The cUSDC token's owner can pause the token itself | [CONFIDENTIALITY.md](CONFIDENTIALITY.md) |
| Escape | Users always get out by themselves: take out of the vault at any time (unless their own proof locks it, at most 30 days), take back an unclaimed link after expiry (at most 365 days) | `withdraw`, `refundClaim` |
| KMS trust | Decryption needs Zama's threshold KMS. No single node can decrypt. Enough KMS nodes colluding, past the threshold, could | [CONFIDENTIALITY.md](CONFIDENTIALITY.md) |
| Relayer trust | The relayer carries encrypted inputs and decryption requests. It never sees plaintext. If it is down, no new encrypted action or decryption works; funds stay safe and on chain | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Audit | **Not done** | [PRODUCTION.md](PRODUCTION.md) |

An owner pause would add an admin who could freeze everyone's money. Lattice leaves it out on purpose. Adding
one is a v2 decision that needs a redeploy and a new run, and it is not made here.
