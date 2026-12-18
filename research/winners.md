# Past Winners — Research for Kalyptra Repo Design

> Note (18 Dec): the "Season 6" naming below comes from a Zama post that
> was not re-verified. The official event is the **BNB Privacy Hackathon**
> (HackQuest), Zama — Confidential Onchain Finance track.

**Date:** 17 Dec 2026 · **Scope:** Zama Developer Program Mainnet Seasons 1–4 winners, PL Genesis (Protocol Labs) Zama winners, and the current BNB Chain Privacy Hackathon / Zama Season 6 brief. Focus: confidential tokens, payments, payroll, distribution/claims, wallets, proof/attestation — the closest analogues to Kalyptra (encrypted USDC balances/payments on BNB Smart Chain testnet via Zama FHE; private balance, private send, payroll CSV, expiring claim links, yes/no proof-of-funds; no API/agents).

**Method & honesty notes**

- Sources are Zama's own winner announcements plus the public GitHub repos they link, fetched and read on 17 Dec 2026. Repo facts below (structure, README sections, licences, addresses) are as observed that day; winners keep editing after winning, so a repo today may be better (or deader) than at judging.
- **There are no past BNB Chain Privacy Hackathon winners to study.** The hackathon running 15 Dec 2026 – 15 Jan 2027 ($65k base prizes, 9 tracks, Zama track = Season 6, 10,000 cUSDT) is the current/first edition in this form. Kalyptra is competing in it, not following it. The transferable evidence is therefore Zama Seasons 1–4 + PL Genesis.
- Prize amounts are only stated where Zama published them (Seasons 2–3, 6). Season 1 and PL Genesis posts name tracks, not amounts.
- Patterns only — nothing here is a licence to copy code/text. Licences noted per repo; several winners have **no licence file at all**, which legally means all-rights-reserved despite being public.

---

## 1. The judging frame Kalyptra is actually in (Season 6)

Source: Zama, "Developer Program Mainnet Season 6: Build Confidential Finance on BNB Chain" (15 Dec 2026) — https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain

**Submission requirements:** functioning app on Zama Protocol deployed on **BNB Smart Chain testnet**; smart-contract + frontend codebase; working demo on a website; clear well-structured documentation; **3-minute video demo**; X thread/article introducing the project.

**Judging criteria (verbatim intent):**

1. **Use case** — does confidentiality unlock something previously impossible? Would the app break if the data were public?
2. **Confidentiality design** — what stays encrypted, and who can decrypt it?
3. **Functionality** — does it work end-to-end on BSC testnet?
4. **UX** — does working with encrypted state feel simple?
5. **Mainnet readiness** — is the code clean, well-tested, and documented?

Suggested directions explicitly include **"confidential stablecoin payments and payroll"** and **"confidential balances in wallets"** — Kalyptra sits dead-centre. Prizes: 3,500 / 2,500 / 2,000 / 1,000 / 1,000 cUSDT (up to 5 winners), plus a 10,000 cUSDT bonus pool for past-season submitters who win any track.

Every repo decision below should be traceable to one of those five criteria. Criterion 5 is the one a repo alone can win or lose.

---

## 2. Winner-by-winner

### 2.1 Paychain — confidential payroll (Season 1, Special Bounty) ⭐ closest payroll analogue

- **What:** Non-custodial payroll SaaS; companies pay employees in stablecoins, amounts FHE-encrypted end-to-end, GDPR-by-design. ERC-7984 wrapper (`cpUSD` backed 1:1 by USDC) + factory deploying one `Payroll` contract per employer + Supabase off-chain layer holding AES-256-GCM-encrypted employee PII.
- **Prize/track:** Season 1 Special Bounty Track winner (amount not published in announcement). Later profiled in Zama "Builder Stories #1" — Zama rewards a real-world, compliance-aware story, not just code.
- **Repo:** https://github.com/patriciaOrtuno28/Paychain-On-Chain-Payroll · **Demo:** paychain-on-chain-payroll-web.vercel.app · YouTube demo linked from README badges.
- **Structure:** pnpm monorepo — `apps/web` (Next.js), `packages/` (contracts + SDK), `dbdiagrams.io/` schema, root `BUSINESS.md`, `GDPR.md`, `SECURITY.md`. Only 6 commits — a big-bang upload, not a history.
- **README:** The most complete of the set (~1,100 lines rendered). Order: tagline → live-demo/YouTube badges → nav table ("Try it now / Understand / Build") → Overview → Why (comparison table vs Request Finance/Coinshift/Superfluid) → Participants & roles (admin/employer/employee, incl. exactly who can decrypt what) → Architecture diagram (ASCII) → Smart contracts with function tables → On-chain/off-chain boundary → GDPR → Security → Repo structure → Local deployment (6 steps) → Sepolia deployment (8 steps, faucets, RPC, Supabase, env) → End-to-end user flow → Tech stack table → Additional docs → Vulnerability reporting.
- **Proof artefacts:** live demo + video + Sepolia deployment instructions. Weakness: **no deployed contract addresses table in the README** (addresses live in generated SDK files), and the clone command still says `your-org/zama-special-bounty-feb-2026` — a template leftover. Tests exist (`pnpm contracts:test`) but no test count/coverage claimed.
- **Licence:** README badge claims BSD-3-Clause-Clear, but **no LICENSE file in repo root** — badge without the legal text.
- **Why it won (inferred from Zama's framing):** payroll is the canonical "cannot exist in public" use case; non-custodial + GDPR/compliance narrative; complete employer+employee portals; documentation that reads like a product, not a hack.

### 2.2 DripPay — confidential payroll (PL Genesis winner) ⭐ closest demo-flow analogue

- **What:** Private payroll on Sepolia; salaries encrypted client-side (`euint64`), contract does `FHE.add` payroll math, employees decrypt own balance and withdraw real ETH/ERC-20. Factory + per-org contract. CSV bulk import, payslip PDFs, budget check (`FHE` comparison), encrypted total payroll cost.
- **Prize/track:** One of 5 Zama-built winners at PL Genesis (880 projects, 51 on Zama). Amount not stated in Zama post. README lists target bounties (Zama, Crecimiento, Funding the Commons, Fresh Code $50k pool).
- **Repo:** https://github.com/martinvibes/DripPay · **Demo:** drip-payy.xyz · **Video:** linked in Zama post.
- **Structure:** Minimal — `contract/` (Hardhat: `OrganizationFactory.sol`, `Organization.sol`, `TestToken.sol`, `scripts/deploy.ts`) + `frontend/` (Next.js) + README + screenshot. 42 commits. **No test directory visible in the documented structure** — the weakest testing story of the payroll pair.
- **README:** Excellent judge ergonomics, ~590 lines: Problem → Solution → How It Works (ASCII sequence diagram) → Tech stack table → Project structure tree → Smart contracts (function tables + the one key `FHE.add` snippet) → Quickstart (incl. **deployed factory address `0xE7121d656dc7DF514242Ba516AE8a8e061d3336A` on Sepolia, linked to Etherscan**) → User flows (employer/employee numbered steps) → "The FHE Part (for the curious)" with encrypt/add/decrypt code snippets → Design rationale → Hackathon → Completed vs Roadmap checklist. Clone URL placeholder (`your-username/DripPay`) again not fixed.
- **Proof artefacts:** live app, docs pages inside the app (`/docs`), deployed address, demo video, **interactive no-wallet demo mode (guided 4-step walkthrough)** — a standout judge-proofing feature.
- **Licence:** none found.
- **Why it won:** complete loop (create org → add encrypted salaries → deposit → run payroll → employee decrypts → withdraws) with consumer-grade polish; employee auto-discovery (no contract-address sharing); honest completed/roadmap split. Note its roadmap Phase 2 is literally Kalyptra's proof-of-funds idea ("prove salary above $X without revealing it") — Kalyptra shipping that as a working feature is a differentiator, not a copy.

### 2.3 Senza — confidential wallet extension (Season 1, Builder Track) ⭐ closest balance/send analogue

- **What:** Chrome extension wallet; ERC-7984 `cUSDC`/`cUSDT` wrap/unwrap, confidential send, decrypt-on-demand balances, EIP-6963/EIP-1193 dApp connectivity, subgraph activity feed.
- **Prize/track:** Season 1 Builder Track.
- **Repo:** https://github.com/Femtech-web/Senza · **Demo:** Chrome Web Store listing + YouTube demo (youtu.be/ZihMXiNSEdk) embedded at README top.
- **Structure:** `extension/` + `hardhat/` (contracts, deploy, test, scripts) + `subgraph/` + `docs/` (`ARCHITECTURE.md`, `FEATURE_MATRIX.md`, `SECURITY_MODEL.md`) + `assets/`. GitHub topics set properly (erc-7984, fhevm, zama, wallet…).
- **README:** ~780 lines, TOC-led: Demo video first, then What/Core capabilities/Standards (ERC-7984, EIP-1193/6963/712/191/4361 listed), End-to-end flow, Architecture per layer, **Security model** (AES-256-GCM vault, PBKDF2 310k iterations, explicit "not security-audited" disclaimer), Repo structure, Quick start, Deployment, **Testing with named test files and what each covers**, **Configuration & addresses table** (Sepolia USDC/USDT, cUSDC `0xbd7793f5…`, cUSDT `0xf51fE73B…`, helper contract), Roadmap, **Troubleshooting** (FHE status stuck, decrypt errors, dApp prompt), Current scope.
- **Proof artefacts:** store listing (real distribution), video, addresses, test coverage description.
- **Licence:** **MIT** (LICENSE file present).
- **Why it won:** Zama called it "what consumer-facing confidentiality looks like when built correctly" — familiar wallet UX, standards compliance, decrypt-on-demand as the core interaction. Directly relevant: Kalyptra's private-balance reveal should feel like this.

### 2.4 BlindPay — merchant invoice payments (Season 1, Builder Track) ⚠️ cautionary tale

- **What:** Merchants generate invoices, receive FHEVM payments; amounts visible only to parties, settlement verifiable.
- **Repo:** linked from Zama's Season 1 post as github.com/Jemiiah/BlindPay — **404 when checked 17 Dec 2026**. Demo was blind-pay.vercel.app.
- **Lesson:** a winner whose repo later vanished. Whatever it scored at judging, it now fails criterion 5 retroactively and can't be studied/reused. For Kalyptra: the repo must stay public, links must be re-checked before submission, and the demo must not depend on a repo that can disappear. (Same failure: Season 2 winner zWallet's repo, github.com/dordunu1/zwallet-newUI, also 404s now.)

### 2.5 AttestRail — confidential compliance attestations (Season 2, Builder Track) ⭐ closest proof-of-funds analogue

- **What:** Eligibility checks over encrypted compliance attributes; only the final `ebool` is publicly decryptable; transfers gated in encrypted domain via `FHE.select`. This is the same shape as Kalyptra's yes/no proof-of-funds: compute on ciphertext, reveal exactly one bit.
- **Prize/track:** Season 2 Builder Track (7 winners × 1,000 cUSDT per season brief; 234 submissions, 15 winners overall).
- **Repo:** https://github.com/LevCey/AttestRail · **Demo:** attestrail.com.
- **Structure:** The most "mainnet-readiness" repo of the set: `contracts/`, `test/`, `app/` + `frontend/`, `attester/`, `docs/` + `docs-site/`, `scripts/`, `tasks/`, **`.github/workflows`** (CI), solhint/solcover/prettier configs, `.env.example`. 45 commits.
- **README:** Short, dense, evidence-first (~380 lines): winner badge line → **Status** ("5 contracts deployed to Sepolia, 16 passing tests") → **deployment table with 5 Etherscan-linked addresses + role addresses** → **measured latency table** (median ~48s end-to-end, P90, 0% failure, avg gas ~866k) → Architecture flow → Contract table → Encrypted-state summary ("only the ebool becomes readable") → Quick start → **Test coverage table by category** (eligible path, blocked paths, guards, trust layer, selective disclosure — 16 total) → **Disclosure & inference exposure** (what's revealed, inference risk over repeated checks, DoS surface, ACL irreversibility, mock-attester limits, post-MVP mitigations) → **Why FHE, not ZK** → Structure → Licence → Docs links.
- **Proof artefacts:** addresses, test counts, measured performance, honest threat model. No video embedded in README (announcement/thread links instead).
- **Licence:** **BSD-3-Clause-Clear** with LICENSE file.
- **Why it won:** it answers judging criterion 2 (confidentiality design) better than anyone — including the uncomfortable parts. Kalyptra's proof-of-funds needs exactly this treatment: one bit revealed, inference risk of repeated proofs, ACL grants are append-only/irreversible.

### 2.6 ZamaDrop — encrypted airdrop allocations (Season 2, Special Bounty/OpenBuild) ⭐ closest claim-link analogue

- **What:** Per-recipient allocations FHE-encrypted; campaign total/recipient count/claim progress public; contract verifies `sum(allocations) == declaredTotal` under encryption; auditor can decrypt aggregate claimed total only; KMS-signature-gated settlement (`FHE.checkSignatures`).
- **Prize/track:** Season 2 Special Bounty (OpenBuild APAC; 5 winners × 1,000 cUSDT).
- **Repo:** https://github.com/0xErnest/zamadrop (note: Zama post links a different owner path, huaruic/zamadrop — link drift again) · **Demo:** zamadrop.xyz.
- **Structure:** `contracts/`, `test/`, `frontend/`, `backend/`, `deploy/` + **`deployments/`** (JSON source of truth), `docs/`, `scripts/` (incl. recovery/verification helpers), `openspec/`, `.env.example`, bilingual README (`README.zh-CN.md`), `AGENTS.md`/`CLAUDE.md`. 115 commits — real iteration history.
- **README:** ~555 lines: TL;DR → Key features → Highlights (versioned changelog: V7 in-browser KMS active-pull, hardening, Sepolia-validated, 26 tests + real-MetaMask E2E) → Problem/Solution with **visibility table (public / encrypted / auditor-only)** → Architecture (Mermaid) + 4 roles → **Live deployment table** (MockToken, campaign contract, campaign params, previous deployments archived) → Contract interface table (function/caller/purpose) → Local dev → **Testing (26 Hardhat fhEVM-mock tests + Playwright/Synpress E2E, incl. forged-amount revert test)** → Structure → Security model → Roadmap → Demo video → Docs → Contributing → Licence.
- **Proof artefacts:** deployments JSON, archived previous deployments, E2E with real MetaMask, explicit privacy boundary ("recipient membership is public by design").
- **Licence:** **MIT**.
- **Why it won:** public accountability + private amounts, invariant checked under encryption, and engineering hardening narrated as versioned progress. For Kalyptra claim links: expiry, single-claim atomicity, and "who/what is public" boundary belong in the README exactly like this.

### 2.7 Paayee — consumer private payments (Season 3, Builder Track 4th, 1,000 cUSDT) ⚠️ scope caution

- **What:** Mobile money app (Expo) for NGN + private cUSDC/cUSDT balances, Privy embedded wallets, Supabase, backend worker/indexer.
- **Repo:** https://github.com/Femtech-web/Paayee · **Demo:** Expo APK artifact link (not a website — would fail Season 6's "working demo deployed on a website" as-is).
- **Structure:** `app/`, `backend/`, `contracts/`, `indexer/`, `supabase/`, `docs/`. 9 commits. No licence, no addresses, no tests documented.
- **README:** ~270 lines, conceptually strong — Money Model (two buckets, never auto-convert), Privacy Boundary ("public deposit details are ingress facts; private balance begins after shielding"), Core Flows, Repository Layout — but ends with a **route-status table where most routes are Paused/Disabled** and Production Notes admitting leaked dev secrets to rotate and routes not yet settling end-to-end. It still placed 4th on consumer framing, but this is the anti-pattern for Kalyptra's "narrow, works end to end perfectly": breadth (fiat rails, bank payouts, handles) diluted completion.
- **Licence:** none.
- **Why it placed / lesson:** emerging-market consumer simplicity is a story Zama likes (same builder as Senza/Circux — repeat winners are a pattern, see §3). But a status table full of "paused" is survivable at 4th place, not 1st.

### 2.8 Veilflow — confidential token distribution console (Season 3, Special Bounty 1st, 2,500 cUSDT) ⭐ closest claim-page/UX analogue

- **What:** Airdrops/vesting/disperse console on TokenOps SDK + ERC-7984; branded standalone claim pages (`/claim/:slug`), selective disclosure to auditors, "redaction reveal" UX (censor bar lifts on decrypt).
- **Repo:** https://github.com/YanYuanFE/veilflow · **Demo:** veilflow.vercel.app. 56 commits.
- **Structure:** Frontend-first monorepo: `src/` (routes/components/lib), `api/` (Vercel functions), `drizzle/` + Neon Postgres, `.env.example`. **No contracts directory** — deliberately reuses TokenOps SDK's deployed contracts, and the README argues this explicitly ("a deliberate architecture choice, not a gap… rather than forking its own").
- **README:** ~340 lines, tight: What/Why confidential ("plaintext never leaves the issuer's browser" as a red line) → Features table by instrument → How it works diagram + **layer/guarantee table (on-chain / backend / client-only)** → Tech stack → Getting started (incl. `pnpm test` unit tests for parsing/validation/schedule math) → Project structure → Smart contracts (SDK lifecycle table + **Sepolia addresses table**: airdrop factory, disperse singleton, wrappers registry, cUSDT) → Acknowledgements (names the bounty) → Licence.
- **Proof artefacts:** live demo, addresses, unit tests, design system described in one line. No video in README.
- **Licence:** MIT stated in README; no LICENSE file in root listing.
- **Why it won 1st in its track:** one console, three instruments, claim UX treated as a customer-facing product, confidentiality boundary stated as a guarantee table, and reused audited primitives instead of reinventing. Kalyptra's expiring claim links should borrow the *pattern*: standalone claim page, no app chrome, recipient sees only their figure after decrypt.

### 2.9 cToken — ERC-7984 wrapper registry interface (Season 3, Bounty Track 1st, 1,500 cUSDT) ⭐ closest shield/unshield plumbing analogue

- **What:** Browser/utility for ERC-20 ↔ ERC-7984 pairs on Sepolia + mainnet: shield/unshield, decrypt balances, delegated decryption, mint mocks, deploy-your-own wrapper scripts.
- **Repo:** https://github.com/dordunu1/c7984 · **Demo:** ct-7984-chriswilder.netlify.app. 41 commits.
- **Structure:** `frontend/`, `contracts/` (Hardhat, `ConfidentialTokenWrapper.sol`, deploy scripts), `relayer-web-proxy/` (keeps relayer API key server-side), `indexer/`, `config/` (official pair snapshots), `database/`, `shared/`, `netlify.toml`.
- **README:** ~680 lines, operator-manual style: **bounty submission checklist table** mapping each required item to where it's documented → Supported networks table (chain IDs, when an API key is/isn't needed) → Application guide (sidebar route table) → Relayer proxy (local + deploy, secret-handling rules) → Run/env tables → i18n → Deployment scripts (one-command mock+wrapper) → How registry is sourced (hybrid on-chain + metadata) → How to add a pair → Project layout → **Manual test checklist table (step × network)** → Quick onboarding checklist.
- **Proof artefacts:** live mainnet+testnet app, deploy scripts that print paste-ready config, manual QA checklist. No automated test suite documented; no licence.
- **Why it won:** it made the plumbing legible and checkable — a judge can verify every bounty requirement from the README alone. The submission-checklist table is worth copying verbatim in spirit.

### Also-rans worth knowing (not deep-dived)

- **Confidential Safe Wallet** (Season 3 Builder 1st, 2,500 cUSDT) — Safe multisig UX + encrypted amounts; won by extending a standard judges already trust. Repo: github.com/00Xchriswilder-fhevm-hub/safe-wallet-monorepo (branch `feat/erc-7984-zama` — branch links are fragile; prefer main).
- **Ghostlend / Confidential Buybacks / Cifra** (Season 3 Builder 2nd/3rd/5th) — lending, treasury dark pool, invoice factoring: each one sharp "public = broken" use case.
- **Season 4** (confidential PoolTogether rebuild): SaveTogether, CachePot, confipool — brief explicitly demanded "a working product rather than a proof of concept," deposits/balances/winnings encrypted, draws verifiable. Same three repeat names (Himess__, yanyuan888, realchriswilder).
- **Season 1 MARC Protocol / Contracks / CipherMint** — agents (out of Kalyptra scope), legal agreements, UBI. Range was the signal Zama praised.

---

## 3. Cross-winner patterns — what judges actually rewarded

1. **Confidentiality is load-bearing, stated in one sentence.** Every winner's first paragraph is "X cannot exist / breaks if public" (salaries, allocations, invoice amounts, eligibility). Zama's own write-ups repeat this framing; Season 6 criterion 1 is literally this test.
2. **A who-can-decrypt-what table.** Paychain (roles), AttestRail (only the ebool), ZamaDrop (public/encrypted/auditor), Veilflow (layer/guarantee). Criterion 2 is answered in a table, not prose. Winners also state what stays public (addresses, timing, membership, totals) — honesty about the boundary reads as competence, and Zama itself stresses addresses/timing remain public on BSC.
3. **End-to-end loop over feature count.** DripPay, Senza, Veilflow, ZamaDrop each complete one loop flawlessly. Paayee's breadth-with-paused-routes placed lower. This validates Kalyptra's narrow philosophy — but note Kalyptra has *five* features; each must be a closed loop or it reads as Paayee.
4. **Live demo + video + addresses, above the fold.** Badges/links in the first screen (Paychain, DripPay, Senza), deployment tables with explorer links (AttestRail, ZamaDrop, Veilflow, Senza). DripPay's no-wallet guided demo removes the biggest judging friction.
5. **Reuse standards/primitives, say so.** ERC-7984 + OpenZeppelin Confidential Contracts (Paychain, Senza, cToken), TokenOps SDK (Veilflow), Safe (Confidential Safe). Nobody won by forking crypto. Kalyptra wrapping official cUSDC/mock on BSC testnet is the same move — name it as deliberate.
6. **Tests with counts and categories.** AttestRail (16, by category), ZamaDrop (26 + real-wallet E2E), Senza (named suites + coverage list), Veilflow (unit tests for parsing/math). cToken substitutes a manual checklist. DripPay/Paayee document none — and they're the ones you'd least trust with funds. Criterion 5 says "well-tested" out loud.
7. **Honest limits section.** AttestRail's inference/DoS/ACL-irreversibility disclosure, ZamaDrop's public-membership boundary, Senza's "not audited", Paayee's status table. Judges reward calibrated honesty; it also pre-empts the hardest questions.
8. **Repeat winners compound.** Chris Wilder (bootcamp, Safe, cToken, confipool), Femtech-web/DefiPreacher (Senza, Circux, Paayee), YanYuan (SealPad, Veilflow, CachePot), Himess (Ghostlend, SaveTogether). Consistent, legible, finished submissions across seasons beat one-off brilliance — and Season 6's bonus pool literally pays for returning.
9. **Documentation as product.** Docs inside the app (DripPay `/docs`), docs folders (Senza, AttestRail), submission checklist (cToken), troubleshooting (Senza). Season 6 requires "clear, well-structured documentation" as a submission item, not a nice-to-have.
10. **Failure modes are mundane:** dead repo links (BlindPay, zWallet), placeholder clone URLs (Paychain, DripPay), licence badge without LICENSE file (Paychain, Veilflow), no licence at all (DripPay, Paayee, cToken), APK instead of website demo (Paayee), branch-pinned repo links (Safe). None of these require talent to avoid — just a pre-submission checklist.

---

## 4. Recommended Kalyptra repo blueprint (patterns applied)

### 4.1 Structure

Keep it boring and complete; mirror the winners' contracts/frontend split with tests and deployments as first-class citizens:

```
kalyptra/
├── README.md                  # judge-facing, see §4.2
├── LICENSE                    # MIT (actual file — Senza/ZamaDrop pattern)
├── SECURITY.md                # threat model + unaudited disclaimer + reporting
├── docs/
│   ├── ARCHITECTURE.md        # diagrams, FHE flows, ACL map
│   ├── CONFIDENTIALITY.md     # who-can-decrypt table, public boundary, inference risks
│   └── DEMO.md                # 3-min video script + judge walkthrough (sample account)
├── contracts/                 # Hardhat (or Foundry — pick one, document commands)
│   ├── contracts/             # Kalyptra core: claim links, proof-of-funds, payroll batch
│   ├── test/                  # fhEVM-mock tests, named by feature
│   ├── scripts/               # deploy + seed demo data + verify
│   └── deployments/
│       └── bsc-testnet.json   # addresses + tx hashes + block numbers (ZamaDrop pattern)
├── frontend/                  # the app (existing UI identity untouched)
│   ├── src/…
│   └── .env.example
├── .env.example               # every var documented, no secrets
└── .github/workflows/ci.yml   # compile + test on push (AttestRail pattern)
```

Notes: no backend unless claim links truly need one — if they do, Veilflow's rule applies and must be stated: backend sees ciphertext/metadata only, never plaintext amounts. No `AGENTS.md`/SDK/API surface (out of scope by decision; don't let repo structure imply otherwise).

### 4.2 README skeleton (order matters — first screen sells)

1. **Name + one-line claim** ("Private USDC on BNB Chain. Balances and amounts encrypted; only you can decrypt.") + screenshot of home.
2. **Badge/link row:** Live demo · 3-min video · BSC testnet contracts (explorer) · Licence MIT · Built with Zama.
3. **Submission checklist table** (cToken pattern): each Season 6 requirement → where it lives (demo URL, repo paths, docs, video, X thread).
4. **Try it in 2 minutes:** sample/demo account path, faucet links (tBNB, test USDC), exact clicks. No-wallet or sample-account entry if possible (DripPay pattern; Kalyptra already wins on sample account per prior comparison — surface it here).
5. **The problem / why public breaks it** — 5 lines max.
6. **What Kalyptra does** — five features, each one line + status (all working; no Paayee-style paused table).
7. **Confidentiality design table** — rows: balance, send amount, payroll amounts, claim amount, proof-of-funds result, addresses, timing, claim existence/expiry. Columns: encrypted? who can decrypt? public? Plus ACL irreversibility + repeated-proof inference note (AttestRail pattern).
8. **How it works** — one diagram + numbered end-to-end flow per feature (shield → balance reveal → private send → payroll CSV → claim link → proof-of-funds yes/no).
9. **Deployed contracts (BSC testnet)** — table: contract, address (BscScan-linked), purpose; underlying USDC mock + confidential wrapper addresses; deploy tx hashes. Source of truth also in `deployments/bsc-testnet.json`.
10. **Architecture** — layers + guarantee table (on-chain / client-only / any backend).
11. **Quickstart** — prerequisites, clone (real URL), install, env, run frontend against testnet; then local contracts + tests.
12. **Testing** — command, count, category table (see §4.3), CI badge.
13. **Security & limits** — unaudited, testnet only, what's public, key-trust/relayer model disclosed plainly, link SECURITY.md.
14. **Roadmap** — short, honest, post-hackathon only (mainnet when Zama BSC mainnet lands Q1 2027, etc.). No API/agents promises.
15. **Licence + acknowledgements** (Zama, OpenZeppelin ERC-7984).

Length target: Senza/Veilflow territory (~350–700 lines). Paychain-length is fine only if every section earns it; AttestRail proves short+dense wins too.

### 4.3 Testing matrix (criterion 5 evidence)

Aim AttestRail/ZamaDrop standard: fhEVM-mock Hardhat suite, count stated in README, categories mirroring features + abuse cases:

- **Shield/unshield:** wrap mints confidential balance; unwrap returns underlying; insufficient-balance behaviour.
- **Private send:** recipient balance increases (decrypt-verify in mock), sender decreases, third party cannot decrypt either.
- **Payroll CSV:** batch of N recipients credited correctly; duplicate run / replay protection; malformed/oversized batch reverts; total debited equals sum under encryption if claimed.
- **Claim links:** claim before expiry succeeds once; second claim reverts; claim after expiry reverts; wrong-secret/claimant reverts; creator reclaim after expiry if supported.
- **Proof-of-funds:** balance ≥ threshold → true; below → false; exact-threshold edge; proof reveals only the bit (assert no amount leakage in events/returns); replay/staleness handling.
- **ACL boundaries:** non-owner decrypt attempts fail; grants are scoped per feature.
- Plus: frontend unit tests for CSV parsing/validation (Veilflow pattern) and a **manual test checklist table** (cToken pattern) for the live testnet demo — dated, with tx hashes from the actual run.

### 4.4 Proof artefacts checklist (before submitting)

- [ ] Live demo URL works logged-out, on BSC testnet, sample account funded
- [ ] 3-minute video: problem (20s) → shield+reveal (30s) → private send + explorer showing no amount (40s) → payroll CSV (40s) → claim link from second wallet (30s) → proof-of-funds yes/no (30s) → confidentiality table + close (10s). Show BscScan ciphertext, not just UI.
- [ ] Contract addresses table + `deployments/bsc-testnet.json`, contracts verified on BscScan if tooling allows
- [ ] README first screen: demo, video, addresses, licence — all links clicked and checked (BlindPay/zWallet lesson)
- [ ] `LICENSE` file present (MIT recommended — matches Senza/ZamaDrop/Veilflow; BSD-3-Clause-Clear matches AttestRail/Zama's own convention if preferred — either, but include the file)
- [ ] Tests green in CI, count in README matches reality
- [ ] X thread published, linked from README; tag @zama / @BNBCHAIN, #ZamaDeveloperProgram per Season 6 post
- [ ] No placeholder text anywhere (`your-username`, TODO demos, paused features)
- [ ] Git history shows iteration, not one giant commit (ZamaDrop 115 / Veilflow 56 vs Paychain 6 — Paychain won anyway, but history is free credibility)

### 4.5 What NOT to copy

- Paayee's breadth: fiat rails, bank payouts, handles — anything that ends in a "paused" status table.
- Paychain's Supabase PII layer complexity for a hackathon repo (GDPR docs won points there because payroll SaaS was the product; Kalyptra's CSV payroll doesn't need stored employee PII — say so explicitly as a privacy choice).
- DripPay's AI chatbot, confetti, PDF payslips — polish after loops close, not before.
- Anyone's code or README text. Several repos are unlicensed (all rights reserved); even MIT/BSD ones should be pattern references only for this build.

---

## 5. Source index

**Zama announcements**

- Season 1 winners — https://www.zama.org/post/announcing-the-developer-program-mainnet-season-1-winners
- Season 2 winners — https://www.zama.org/post/announcing-the-developer-program-mainnet-season-2-winners
- Season 3 winners — https://www.zama.org/post/announcing-the-developer-program-mainnet-season-3-winners
- Season 4 winners — https://www.zama.org/post/announcing-the-developer-program-mainnet-season-4-winners
- PL Genesis winners — https://www.zama.org/post/zama-at-the-pl-genesis-hackathon-the-winning-projects
- Season 6 / BNB brief (requirements + judging) — https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain
- Builder Stories #1 (Paychain) — https://www.zama.org/post/zama-builder-stories-1---five-years-with-fhe

**Repos inspected**

- Paychain — https://github.com/patriciaOrtuno28/Paychain-On-Chain-Payroll
- DripPay — https://github.com/martinvibes/DripPay
- Senza — https://github.com/Femtech-web/Senza
- AttestRail — https://github.com/LevCey/AttestRail
- ZamaDrop — https://github.com/0xErnest/zamadrop
- Paayee — https://github.com/Femtech-web/Paayee
- Veilflow — https://github.com/YanYuanFE/veilflow
- cToken — https://github.com/dordunu1/c7984
- BlindPay — github.com/Jemiiah/BlindPay (**404, 17 Dec 2026**)
- zWallet — github.com/dordunu1/zwallet-newUI (**404, 17 Dec 2026**)
