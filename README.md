# Kalyptra

**Private USDC on BNB Chain. If payment amounts were public, payroll would
publish everyone's salary — so balances and amounts are encrypted with Zama
FHE, and only the wallets you choose can read the numbers.**

Kalyptra (κάλυπτρα, “veil”) is a narrow, end-to-end loop on **BNB Smart
Chain testnet (97)**: mint test USDC → shield → private send → recipient
decrypts → payroll from CSV → expiring claim link → yes/no proof-of-funds →
unshield. No API, no agents, no backend. Built for the Zama track of the
BNB Chain Privacy Hackathon (Zama Developer Program Season 6).

> **Try it in 2 minutes, no wallet:** open the app and stay in **Sample
> account** mode — a clearly labelled simulation of the full loop. Switch
> to **Live · BSC testnet** with a browser wallet + tBNB for real encrypted
> transactions. Live demo: _deployment pending — see checklist below._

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
| KalyptraVault | _not yet deployed_ | Payroll, claim links, proof-of-funds escrow |

Source of truth: [contracts/deployments/bsc-testnet.json](contracts/deployments/bsc-testnet.json).
The vault address and deploy tx will be recorded there — trust no other
Kalyptra contract address. (An earlier site footer listed an address with
no code on chain 97; it was not a deployment and is gone.)

## What it does

1. **Private balance** — shield USDC into cUSDC; reveal via a decryption
   permit only your wallet can use.
2. **Private send** — amount encrypted; parties and timing public. The UI
   warns about ERC-7984's silent `min(amount, balance)` semantics instead
   of letting a shortfall surprise you.
3. **Payroll CSV** — pre-fund an encrypted vault balance, pay up to 20
   people per run. Salaries encrypted in-browser; CSV never uploads.
   Underfunded lines pay exactly zero, never a silent partial. Single-use
   run ids prevent double-pay on resubmission.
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

Design decisions, FHE constraints (silent partials, unlimited operators,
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

No private keys or secrets belong in this repo — see `.env.example` and
[SECURITY.md](SECURITY.md).

## Testing

| Suite | Command | Covers |
|---|---|---|
| Contracts (18 tests) | `cd contracts && npm test` | Silent-partial token semantics, deposit crediting actual moved, operator expiry, all-or-nothing withdraw, ACL denial, payroll + underfunded-zero + replay/batch guards, claim bound/ephemeral/expiry/refund, proof threshold edge + forged-reveal rejection + lock |
| App unit (4 tests) | `cd app && npm test` | Payroll CSV parsing/validation, 6-decimal base-unit conversion |
| App build | `cd app && npm run build` | Typecheck + production bundle |
| CI | `.github/workflows/ci.yml` | All of the above on every push |

Cleartext/mock FHEVM tests simulate encryption, ACL and public decryption
locally. They are necessary, not sufficient: the manual BSC-testnet gate in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#end-to-end-test-plan) must pass
with recorded tx hashes before submission.

## Submission checklist (Season 6)

| Requirement / criterion | Evidence | Status |
|---|---|---|
| Functioning app on Zama Protocol, BSC testnet | `app/` live mode vs official cUSDCMock; vault deploy + live gate in ARCHITECTURE.md | ⏳ vault deploy pending |
| Smart contract + frontend codebase | `contracts/`, `app/` in this repo | ✅ |
| Working demo on a website | Sample + live app; host the `app/` build | ⏳ hosting pending |
| Clear, well-structured documentation | This README, `docs/ARCHITECTURE.md`, `docs/CONFIDENTIALITY.md` | ✅ |
| 3-minute video demo | Script: [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) | ⏳ record after deploy |
| X thread / article | Draft: [docs/X_THREAD.md](docs/X_THREAD.md) | ⏳ publish with links filled |
| Use case — confidentiality essential | Payroll/claims/proof break if amounts public (above) | ✅ |
| Confidentiality design — who decrypts | Table above + `docs/CONFIDENTIALITY.md` | ✅ |
| Functionality — end to end on testnet | Core loop wired; live gate checklist with tx hashes | ⏳ run after deploy |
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

- Deploy vault + run the live gate; record tx hashes; host demo; record
  video; publish thread. *(submission, not roadmap)*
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
docs/        Architecture, confidentiality, video script, X thread draft
research/    Pre-build research (winners, Zama docs, references)
```

## Licence

MIT — see [LICENSE](LICENSE). Zama libraries are BSD-3-Clause-Clear;
ERC-7984 interface shape follows the draft EIP/OpenZeppelin naming.
