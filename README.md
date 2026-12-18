# Kalyptra

[![CI](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml/badge.svg)](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml)

**Private USDC on BNB Chain. If payment amounts were public, payroll would
publish everyone's salary — so balances and amounts are encrypted with Zama
FHE, and only the wallets you choose can read the numbers.**

Kalyptra (κάλυπτρα, “veil”) is a narrow, end-to-end loop on **BNB Smart
Chain testnet (97)**: mint test USDC → shield → private send → recipient
decrypts → payroll from CSV → expiring claim link → yes/no proof-of-funds →
unshield. No API, no agents, no backend. Built for the **Zama — Confidential
Onchain Finance** track of the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)
(hosted by BNB Chain, 15 Dec 2026 – 15 Jan 2027).

> **Live:** <https://kalyptra-app.vercel.app> · **App:** <https://kalyptra-app.vercel.app/app>
>
> **Try it in 2 minutes, no wallet:** open the app and switch to **Sample**
> — a clearly labelled simulation of the full loop. In **Live**, connect a
> browser wallet on BSC testnet with a little free tBNB, then mint free test
> USDC in the app for real encrypted transactions.

<p align="center">
  <img src="docs/img/landing.webp" alt="Kalyptra landing page: Keep your money private on BNB Chain" width="100%">
</p>
<p align="center">
  <img src="docs/img/app.webp" alt="Kalyptra app: encrypted balance, mint, shield and unshield" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="Kalyptra app on a phone" width="22%">
</p>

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
| KalyptraVault | [`0x8df6ddfa1e0556f15d52c55e8ecef056597d7060`](https://testnet.bscscan.com/address/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060) | Payroll, claim links, proof-of-funds escrow (this repo) |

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
| App unit (21 tests) | `cd app && npm test` | Payroll CSV parsing, amount-input validation, 6-decimal conversion, transaction-receipt checks, vault error ABI matches the contract |
| App build | `cd app && npm run build` | Typecheck + production bundle |
| CI | `.github/workflows/ci.yml` | All of the above on every push |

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
| Functionality — end to end on testnet | Live proof run 17 Dec 2026, every step decrypted-verified | ✅ |
| UX — encrypted state feels simple | Sample account, reveal-on-demand, plain-language operator warning | ✅ |
| Mainnet readiness — clean, tested, documented | 22 automated tests, CI, exact version pins, honest limits | ✅ |

## Security and limits

Unaudited, testnet-only, mock tokens — no real value. Confidentiality
rests on Zama's threshold KMS/coprocessors and relayer availability
(committee-key model, stated plainly). ERC-7984 is a draft standard.
ERC-7984 operator grants are unlimited until expiry; Kalyptra requests
10-minute windows and warns in the UI. BSC mainnet for Zama is planned
Q1 2027; Kalyptra targets testnet only. See [SECURITY.md](SECURITY.md).

## Roadmap (honest, post-hackathon)

- Record video; publish thread. *(submission, not roadmap)*
- Benchmark payroll batch size against the real HCU budget; raise the
  20-recipient cap only with measurements.
- Compile-spike OpenZeppelin confidential-contracts against FHEVM 0.14+;
  consider an in-token proof only if it beats the escrow design.
- Mainnet readiness when Zama BSC mainnet lands: audit, key-trust review,
  real USDC wrapper — in that order.

Deliberately not planned: API/agent surface, backend PII store, fiat rails.

## Repo layout

```
app/         React + Vite + TS + wagmi + Zama react-sdk (sample + live)
contracts/   Hardhat 3 + FHEVM 0.14: KalyptraVault, interface, mock, tests
landing/     Landing page served at / on kalyptra-app.vercel.app
scripts/     build-site.sh: landing at /, app at /app/, into site-dist/
vercel.json  How Vercel builds and serves the site from this repo
docs/        Architecture, confidentiality, video script, X thread, screenshots
research/    Pre-build research (winners, Zama docs, references)
.github/     CI: contract tests, app tests and build on every push
```

## Licence

MIT — see [LICENSE](LICENSE). Zama libraries are BSD-3-Clause-Clear;
ERC-7984 interface shape follows the draft EIP/OpenZeppelin naming.
