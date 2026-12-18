# Kalyptra

[![CI](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml/badge.svg)](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml)
[![On-chain proof](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml/badge.svg)](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml)
[![Sourcify](https://img.shields.io/badge/Sourcify-exact%20match-1d4f35)](https://sourcify.dev/server/v2/contract/97/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060)
[![tests](https://img.shields.io/badge/tests-18%20contract%20%C2%B7%2037%20app-1d4f35)](#testing)
[![coverage](https://img.shields.io/badge/vault%20line%20coverage-93%25-1d4f35)](docs/SLITHER.md#coverage)
[![Slither](https://img.shields.io/badge/Slither-0%20high-1d4f35)](docs/SLITHER.md)
[![track](https://img.shields.io/badge/BNB%20Privacy%20Hackathon-Zama%20track-ffd208)](#for-the-judges)

**Pay people in USDC on BNB Chain without publishing how much.** Balances and amounts are encrypted with Zama
FHE. Only the wallets you choose can read the numbers.

> **What it means for your money.** You pay your team in USDC. On a normal chain, anyone can open the explorer
> and read every salary. With Kalyptra the explorer shows who was paid and when, never how much, and each person
> can open only their own amount. The same goes for a payment to one wallet, a claim link, and a proof that you
> hold "at least X".

**Proven on chain.** On 17 Dec 2026 the whole loop ran on BSC testnet against the real Zama Protocol: a 25 USDC
private send, a payroll of 100 and 150, a 50 USDC claim link and a yes/no proof of funds. A script then searched
every one of those transactions: **the hidden amounts appear nowhere on chain**, while the amounts that are public
by design (1,000 in, 10 out, the proof's threshold) are found where they should be.
[What the evidence shows](#what-the-evidence-shows).

**[App](https://kalyptra-app.vercel.app/app/)** · [Try it with no wallet](https://kalyptra-app.vercel.app/app/?sample=1) ·
[Site](https://kalyptra-app.vercel.app) · [Check every number](#check-it-yourself-in-90-seconds) ·
[Path to production](docs/PRODUCTION.md)

<p align="center">
  <img src="docs/img/app.webp" alt="Kalyptra app: private balance, wallet balance and four actions" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="Kalyptra app on a phone" width="22%">
</p>

## What the evidence shows

Each finding links to the transaction or check behind it. `node evidence/verify.mjs` re-reads all of them.

1. **The full loop works on the real Zama Protocol.** 12 transactions on BSC testnet, from minting test USDC to
   cashing out, all succeeded and did what the record says, read from their own logs. [Live proof run](#live-proof-run--17-dec-2026-real-txs-chain-97)
2. **Hidden amounts are not on chain.** The script searches each private transaction's calldata, every log topic
   and every log's data for the plaintext amount. 25, 600, 100, 150 and 50 USDC are not there. As a control, the
   same search finds 1,000 USDC in the mint and the shield, 10 USDC in the cash out and the 300 USDC proof
   threshold, which are public by design.
3. **The explorer shows who and when, not how much.** Side by side:

   | | Public USDC transfer ([mint](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d)) | Kalyptra private send ([send](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d)) |
   |---|---|---|
   | Event | `Transfer(from, to, value)` | `ConfidentialTransfer(from, to, amount)` |
   | From, to | visible | visible |
   | Amount | `1000000000` (1,000 USDC) | `0x4c89fc1758da…`, an encrypted handle |

4. **Each person reads only their own amount.** Recorded on 17 Dec by decrypting with each wallet's own permit:
   the recipient read 25, then 125 after payroll, then 175 after the claim; the second employee read 150.
   (Recorded, not re-checkable without those wallets' keys. The permission rules are tested in
   `contracts/test/`, including "a third party cannot decrypt someone else's vault balance".)
5. **A proof of funds reveals one bit.** Proof #0, "at least 300 USDC" over a 350 USDC vault, reads **YES** on chain
   today, and the balance was never published. The answer is checked against Zama's KMS signatures before it is
   stored.
6. **The deployed vault is this repo's code.** Sourcify reports an exact match, creation and runtime, for
   [`0x8df6…7060`](https://sourcify.dev/server/v2/contract/97/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060). The
   official cUSDC wrapper is verified there too.
7. **Permissions end on their own.** The vault's permission to move cUSDC expired without anyone revoking it. The
   app asks for 10 minutes. The 17 Dec scripted run used about an hour (3,597 s), and the script reports that.
8. **Checked code.** 18 contract tests with 93% line coverage on the vault, 37 app unit tests, and Slither in CI with
   0 high-impact findings, the rest triaged in [docs/SLITHER.md](docs/SLITHER.md).

## For the judges

The Zama track's criteria, and where to see each one.

| Criterion | Where to see it |
|---|---|
| **Use case:** what becomes possible when financial data stays confidential | Payroll without publishing salaries, payments without publishing amounts, claim links for people without a wallet, and proof of funds without showing a balance. Each one is useless if the amounts are public. [What it does](#what-it-does) |
| **Confidentiality design:** what stays encrypted and who can decrypt it | [Who can decrypt what](#who-can-decrypt-what), [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md) (including the token owner's powers and what an observer could see), and finding 2 above: the hidden amounts are not on chain |
| **Functionality:** the full application on BNB Smart Chain testnet | The [live proof run](#live-proof-run--17-dec-2026-real-txs-chain-97), with 12 transactions re-checked by `node evidence/verify.mjs` and daily by the [On-chain proof](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml) workflow. The [app](https://kalyptra-app.vercel.app/app/) runs every step in Live mode |
| **User experience:** encrypted state made simple | One page per job: Home (balances and four actions), Send, Payroll, Claim links, Prove. Plain wording, the technical detail behind "How this works", and a Sample mode that walks the whole loop with no wallet |
| **Mainnet readiness:** clean, tested, documented code and a path to production | Source verified on Sourcify, tests and coverage, Slither in CI, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/PRODUCTION.md](docs/PRODUCTION.md): what is ready, what blocks mainnet, and six changes written up for independent review |

## Check it yourself in 90 seconds

1. Open the app with **[no wallet](https://kalyptra-app.vercel.app/app/?sample=1)**: Sample mode walks the whole
   loop with local numbers. It is labelled "Sample · nothing on-chain".
2. Open the **[private send](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d#eventlog)**
   on BscScan and look at its logs: two addresses and an encrypted handle. Then open the
   **[mint](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d#eventlog)**:
   the amount is right there.
3. Run the checks. Node 22, no keys, nothing to install:

   ```bash
   git clone https://github.com/kaizen-builds/kalyptra && cd kalyptra
   node evidence/verify.mjs
   ```

   It ends with `N checks passed, 0 failed`, or prints each `FAIL` and exits 1.

## Measured

Gas for each step of the 17 Dec live run, read from the receipts.

<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->
| Action | Gas used | Transaction |
|---|---:|---|
| Get test USDC (mint) | 52,575 | [0xc40cf265…](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d) |
| Add: wrap into cUSDC | 374,961 | [0x08d6b899…](https://testnet.bscscan.com/tx/0x08d6b8992469f67fb1feebefed1c69bbdab5d5b3eb8346999b640481d0c38597) |
| Private send | 581,914 | [0xbc5c4743…](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d) |
| Allow the vault for 10 minutes | 51,210 | [0xb1d3635d…](https://testnet.bscscan.com/tx/0xb1d3635d1a448522ef9df24dd0a71deec7a44d2396139718e90a042d34b55603) |
| Move into the vault | 690,471 | [0xd5decc09…](https://testnet.bscscan.com/tx/0xd5decc09c041d57e1498e76152547a2bd16795c0c4c0575954f3cc2ce5986a80) |
| Payroll, 2 people | 1,483,194 | [0xc7c1cca2…](https://testnet.bscscan.com/tx/0xc7c1cca2ea277f418fa7fe0394c45dd828593fba1fa09dbe98e58f98c29f448b) |
| Create a claim link | 1,091,032 | [0x43557c96…](https://testnet.bscscan.com/tx/0x43557c9639927997753064aa59db91188e3980f6a0c0ec300005c6d983b48729) |
| Claim a link | 459,153 | [0x96ac7ede…](https://testnet.bscscan.com/tx/0x96ac7ede49bc8036b46f52aeb2c15656ed4c29e96053b7e062648cb095e3879e) |
| Create a proof | 297,901 | [0xf0a4a43b…](https://testnet.bscscan.com/tx/0xf0a4a43b96c764a1e8210fd6b4bfd7afe171624aa984ec6d7228ab8f308561cc) |
| Reveal the proof's answer | 391,369 | [0xd21b82b9…](https://testnet.bscscan.com/tx/0xd21b82b9a2f05eb94fce3c333333b2c5d9af0be0267894f1de7c7974ee288547) |
| Cash out (final step) | 415,594 | [0x28fbfd0f…](https://testnet.bscscan.com/tx/0x28fbfd0fc12f71fda6fbef80e817a7e6ed21093f8979a8e4c76a6965f1d47508) |

On-chain checks by `node evidence/verify.mjs`: **55 passed, 0 failed** (2026-12-18).
<!-- measured:end -->

## Who can decrypt what

| Data | Encrypted? | Who can read it |
|---|---|---|
| Your cUSDC balance | Yes | Only you |
| Send / salary / claim amounts | Yes | Sender and recipient, each their own |
| Proof-of-funds result | One bit revealed | Everyone — yes/no only, never the balance |
| Addresses, timing, payroll roster, claim existence | No | Everyone (amount-privacy, not anonymity) |
| Shield / unshield amounts | No | Everyone — privacy lives between entry and exit |

Full model, inference risks and key trust: [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md).

## Deployed contracts (BSC testnet, chain 97)

| Contract | Address | Purpose |
|---|---|---|
| USDCMock | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | Public test USDC (official Zama, 6 dec) |
| cUSDCMock | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | ERC-7984 confidential wrapper (official Zama, 6 dec) |
| KalyptraVault | [`0x8df6ddfa1e0556f15d52c55e8ecef056597d7060`](https://testnet.bscscan.com/address/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060) | Payroll, claim links, proof-of-funds escrow (this repo; source [verified on Sourcify](https://sourcify.dev/server/v2/contract/97/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060), exact match) |

Source of truth: [contracts/deployments/bsc-testnet.json](contracts/deployments/bsc-testnet.json)
— trust no other Kalyptra contract address. (An earlier site footer listed an address with
no code on chain 97; it was not a deployment and is gone.)

### Live proof run — 17 Dec 2026 (real txs, chain 97)

Every step below was executed against the real Zama Protocol on BSC
testnet and verified by decryption. Full record in
[contracts/deployments/bsc-testnet.json](contracts/deployments/bsc-testnet.json).

| Step | Result | Tx |
|---|---|---|
| Deploy KalyptraVault | 18,029 bytes on-chain, block 149024694 | [0x955d…5e31](https://testnet.bscscan.com/tx/0x955d5d958f307766bfa78eea498a44de6de4d443cf217ff091076c14a5235e31) |
| Mint + approve | 1,000 test USDC | [mint](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d) · [approve](https://testnet.bscscan.com/tx/0xc9618a5ab47a02183d95752f5df0821f8901ee8c9964095de0162f0b63223788) |
| Shield 1,000 → cUSDC | balance decrypted by owner: **1,000 cUSDC** | [0x08d6…8597](https://testnet.bscscan.com/tx/0x08d6b8992469f67fb1feebefed1c69bbdab5d5b3eb8346999b640481d0c38597) |
| Private send 25 | recipient decrypted: **25 cUSDC** (amount not on explorer) | [0xbc5c…8e1d](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d) |
| Vault deposit 600 | vault balance decrypted: **600 cUSDC** | [0xd5de…6a80](https://testnet.bscscan.com/tx/0xd5decc09c041d57e1498e76152547a2bd16795c0c4c0575954f3cc2ce5986a80) |
| Payroll 100 + 150 | recipients decrypted **125** (incl. earlier 25) and **150 cUSDC** | [0xc7c1…f448b](https://testnet.bscscan.com/tx/0xc7c1cca2ea277f418fa7fe0394c45dd828593fba1fa09dbe98e58f98c29f448b) |
| Claim link 50, bound + ephemeral-signed | escrow decrypted 50; redeemed, claimant at **175 cUSDC** | [create](https://testnet.bscscan.com/tx/0x43557c9639927997753064aa59db91188e3980f6a0c0ec300005c6d983b48729) · [redeem](https://testnet.bscscan.com/tx/0x96ac7ede49bc8036b46f52aeb2c15656ed4c29e96053b7e062648cb095e3879e) |
| Proof-of-funds ≥ 300 (vault 350) | revealed on-chain: **YES**, balance never disclosed | [create](https://testnet.bscscan.com/tx/0xf0a4a43b96c764a1e8210fd6b4bfd7afe171624aa984ec6d7228ab8f308561cc) · [reveal](https://testnet.bscscan.com/tx/0xd21b82b9a2f05eb94fce3c333333b2c5d9af0be0267894f1de7c7974ee288547) |
| Unshield 10 | back to public USDC | [0x28fb…7508](https://testnet.bscscan.com/tx/0x28fbfd0fc12f71fda6fbef80e817a7e6ed21093f8979a8e4c76a6965f1d47508) |

## What it does

1. **Private balance** — shield USDC into cUSDC; reveal via a decryption
   permit only your wallet can use.
2. **Private send** — amount encrypted; parties and timing public. The
   official cUSDC wrapper never reverts on a short balance: the transfer
   succeeds and moves 0. The UI says so and asks you to reveal your balance
   first.
3. **Payroll CSV** — pre-fund an encrypted vault balance, pay up to 20
   people per run. Salaries encrypted in-browser; CSV never uploads.
   Underfunded lines pay exactly zero, never a partial salary. Run ids are
   single-use on-chain, but the app creates a new id on every click, so
   pressing "Pay N people" twice pays twice: press it once.
4. **Expiring claim links** — escrow behind a secret in the link fragment;
   redemption is bound to the claimant (address and/or ephemeral signature)
   so a mempool copy is useless. Funder refunds after expiry.
5. **Proof-of-funds** — prove `balance ≥ threshold` revealing only yes/no,
   computed under FHE over escrowed funds that stay locked until expiry;
   the bit is KMS-verified on-chain.

## How it works

```
browser (React + wagmi + @zama-fhe/react-sdk)
  │  amounts leave only as FHE ciphertext handles
  ▼
BSC testnet:  USDCMock ──shield──▶ cUSDCMock (ERC-7984, official)
                                      ▲
                          KalyptraVault (payroll · claims · proofs)
  Zama Protocol: ACL · FHEVMExecutor · InputVerifier · KMSVerifier
  off-chain: coprocessors + threshold KMS via relayer.testnet.zama.org
```

Design decisions, FHE constraints (silent zero transfers, unlimited operators,
per-handle ACL, input binding), threat model and the live test plan:
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it

Prerequisites: Node ≥ 22.23.4, npm ≥ 10.

```bash
# App (sample mode works with no env at all)
cd app && npm install && npm run dev

# Contracts: compile + cleartext-FHEVM tests
cd contracts && npm install && npm run compile && npm test

# Re-check everything on chain (no keys, no install)
node evidence/verify.mjs
```

Live mode needs a wallet on BSC testnet with tBNB. Payroll/claim/prove
additionally need the vault deployed and its address in `app/.env`:

```bash
cp app/.env.example app/.env   # set VITE_KALYPTRA_VAULT_ADDRESS after deploy
cd contracts
npx hardhat keystore set BSC_TESTNET_PRIVATE_KEY   # deployer key, keystore only
npm run deploy:bsc-testnet
```

`app/.env.production` (committed, public) already points production
builds at the deployed vault, so the hosted app is live end to end.

Build the whole website exactly as Vercel does (landing at `/`, app at
`/app/`, output in `site-dist/`):

```bash
bash scripts/build-site.sh
```

No private keys or secrets belong in this repo — see `.env.example` and
[SECURITY.md](SECURITY.md).

## Testing

| Suite | Command | Covers |
|---|---|---|
| Contracts (18 tests) | `cd contracts && npm test` | Mock-token transfer semantics (see note below), deposit crediting actual moved, operator expiry, all-or-nothing withdraw, ACL denial, payroll + underfunded-zero + replay/batch guards, claim bound/ephemeral/expiry/refund, proof threshold edge + forged-reveal rejection + lock |
| App unit (37 tests) | `cd app && npm test` | Payroll CSV parsing, amount-input validation, 6-decimal conversion, transaction-receipt checks, vault error ABI matches the contract, proof-script event topics match the contract |
| Static analysis | Slither, see [docs/SLITHER.md](docs/SLITHER.md) | 0 high; every medium and low finding triaged |
| On-chain proof (55 checks) | `node evidence/verify.mjs` | Every deployed address, every live-run transaction and its logs, the hidden amounts' absence, today's proof and claim state |
| App build | `cd app && npm run build` | Typecheck + production bundle |
| CI | `.github/workflows/ci.yml`, `.github/workflows/onchain.yml` | Tests, build and Slither on every push; the on-chain proof on every push to `main` and daily |

Cleartext/mock FHEVM tests simulate encryption, ACL and public decryption
locally. Note: the test token (`MockConfidentialToken`) moves
`min(requested, balance)`, while the official cUSDC wrapper moves the full
amount or 0 (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#fhe-constraints-that-shaped-the-design)).
Kalyptra's vault is correct under both; the partial-amount test cases
cover a situation the official token cannot produce. They are necessary, not sufficient: the manual BSC-testnet gate in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#end-to-end-test-plan) must pass
with recorded tx hashes before submission.

## Submission checklist (BNB Privacy Hackathon · Zama track)

Deadline: **15 Jan 2027, 23:59 UTC** on HackQuest. Every entry needs four links: codebase, app website, X post, video pitch.

| Requirement / criterion | Evidence | Status |
|---|---|---|
| HackQuest links: codebase · app website · X post · video | This repo · <https://kalyptra-app.vercel.app> · thread and video pending | ⏳ |
| Functioning app on Zama Protocol, BSC testnet | KalyptraVault deployed; full live run with tx hashes (above) | ✅ |
| Smart contract + frontend codebase | `contracts/`, `app/` in this repo | ✅ |
| Working demo on a website | <https://kalyptra-app.vercel.app> (sample + live) | ✅ |
| Clear, well-structured documentation | This README, `docs/ARCHITECTURE.md`, `docs/CONFIDENTIALITY.md` | ✅ |
| 3-minute video demo | Script: [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) | ⏳ to record |
| X thread / article | Draft: [docs/X_THREAD.md](docs/X_THREAD.md) | ⏳ publish with links filled |
| Use case — confidentiality essential | Payroll/claims/proof break if amounts public (above) | ✅ |
| Confidentiality design — who decrypts | Table above + `docs/CONFIDENTIALITY.md` | ✅ |
| Functionality — end to end on testnet | Live proof run 17 Dec 2026, re-checked by `node evidence/verify.mjs` | ✅ |
| UX — encrypted state feels simple | One page per job, plain wording, sample mode with no wallet | ✅ |
| Mainnet readiness — clean, tested, documented | 18 contract + 37 app tests, Slither in CI, Sourcify-verified source, 55 on-chain checks, [docs/PRODUCTION.md](docs/PRODUCTION.md) | ✅ |

## Security and limits

Unaudited, testnet-only, mock tokens — no real value. Confidentiality
rests on Zama's threshold KMS/coprocessors and relayer availability
(committee-key model, stated plainly). ERC-7984 is a draft standard.
ERC-7984 operator grants are unlimited until expiry; Kalyptra requests
10-minute windows and warns in the UI. BSC mainnet for Zama is planned
Q1 2027; Kalyptra targets testnet only. See [SECURITY.md](SECURITY.md).

## Roadmap

[docs/PRODUCTION.md](docs/PRODUCTION.md): what is ready today, what stands between Kalyptra and mainnet, and six
changes written up for independent review (payroll run ids per pay period, two vault v2 fixes from Slither, an
all-or-nothing test token, funding without an operator, and withdraw/refund screens).

Deliberately not planned: API/agent surface, backend PII store, fiat rails.

## Repo layout

```
app/         React + Vite + TS + wagmi + Zama react-sdk (sample + live)
contracts/   Hardhat 3 + FHEVM 0.14: KalyptraVault, interface, mock, tests
landing/     Landing page served at / on kalyptra-app.vercel.app
scripts/     build-site.sh: landing at /, app at /app/, into site-dist/
vercel.json  How Vercel builds and serves the site from this repo
evidence/    verify.mjs: re-checks every on-chain claim in this README (no keys)
docs/        Architecture, confidentiality, production path, Slither triage, video script, X thread
research/    Pre-build research (winners, Zama docs, references)
.github/     CI: tests, build and Slither on every push; on-chain proof daily
```

## Licence

MIT — see [LICENSE](LICENSE). Zama libraries are BSD-3-Clause-Clear;
ERC-7984 interface shape follows the draft EIP/OpenZeppelin naming.
