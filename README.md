# KALYPTRA

[![track](https://img.shields.io/badge/BNB%20Privacy%20Hackathon-Zama%20track-ffd208)](#for-the-judges)
[![CI](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml/badge.svg)](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml)
[![On-chain proof](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml/badge.svg)](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml)
[![Sourcify](https://img.shields.io/badge/Sourcify-exact%20match-1d4f35)](https://sourcify.dev/server/v2/contract/97/0x4da3608311408e4662ad9843364a87bca9411b7e)
[![tests](https://img.shields.io/badge/tests-29%20contract%20%C2%B7%2072%20app-1d4f35)](#run-it-yourself)
[![Slither](https://img.shields.io/badge/Slither-0%20high-1d4f35)](docs/SLITHER.md)
[![live](https://img.shields.io/badge/live-BNB%20Smart%20Chain%20testnet-10231a)](https://kalyptra-app.vercel.app/app/)

**Yield vaults for USDC on BNB Chain where nobody else can see how much you put in. Kalyptra encrypts every
deposit and position with Zama FHE. Only you, a vault's named auditor, and any auditor you choose to share with,
can read the number.**

On a public chain, a vault deposit is a public number. Anyone can see who is in which vault, with how much, and
when they leave. Kalyptra keeps the vault and hides the amounts.

Zama's BNB Chain launch post (15 Dec 2026) names this use case for lending and yield protocols: "let depositors earn
through confidential vaults on top of your existing markets. Your liquidity stays where it is, and users' positions
stay confidential." That is what Kalyptra is built to be on BNB Chain, on top of Venus, Lista DAO and PancakeSwap. On
testnet today the strategies are mocks and the Venus route is checked on its own. Zama plans its BNB Chain mainnet for
Q1 2027. Kalyptra is not a Zama launch partner, and none of these protocols is a Kalyptra partner.

> **What it means for your money.** You put 500 cUSDC into a vault. On the explorer anyone can see that you
> deposited, and when. Nobody can see how much. If your deposit is under the vault's minimum, the whole amount comes
> straight back and only you can see why. You can leave once your lock ends, and nothing can block that exit.

**Proven on chain.** On 20 Dec 2026 a fresh wallet ran the vaults on BSC testnet against the real Zama Protocol:
deposits, three refusals, an auditor read and a full exit. Then one script re-checked every one of those
transactions, with no keys. **The deposit amounts are not on chain.** [What the evidence shows](#what-the-evidence-shows).

**Honest labels.** The strategies are mocks: nothing is invested. The APY is simulated and paid from reserves the
curator funds. The app and this README say so wherever a rate appears.

| | |
|---|---|
| **Demo** | [App](https://kalyptra-app.vercel.app/app/) (BNB testnet, needs a browser wallet) · [Sample account](https://kalyptra-app.vercel.app/app/?sample=1) (no wallet, labelled "Sample · nothing on-chain") · video: to record |
| **Repo** | You are here. `node evidence/verify-gate.mjs` re-checks the vaults on chain with no keys and no installs |
| **Proof** | The gate's deploy, 4 vaults and 8 run transactions from a fresh wallet and a stranger, plus a Venus testnet supply and redeem, and auditor access granted and revoked: 60 on-chain checks, no keys. Two refusals replayed today and refused again. [contracts/deployments/yield-gate.json](contracts/deployments/yield-gate.json) |
| **Status** | LIVE on testnet: 3 vaults with funded reserves, deposit, entry checks, exit after lock, auditor read. MOCK: strategies, APY, Sample mode. PLANNED: mainnet, audit, real strategies on Venus, Lista DAO and PancakeSwap ([what that would and would not hide](docs/STRATEGIES.md)) |
| **Limits** | Testnet only, unaudited, test tokens. Who deposited, where and when is public; how much is not. [Limits](#limits) |

[Site](https://kalyptra-app.vercel.app) · [How the vaults work](docs/YIELD_GATE.md) · [Strategies and the mainnet route](docs/STRATEGIES.md) · [Check every number](docs/verify.md) · [Path to production](docs/PRODUCTION.md)

<p align="center">
  <img src="docs/img/app.webp" alt="Kalyptra app: three vaults, each with a simulated APY, risk, lock and who may enter" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="Kalyptra vaults on a phone" width="22%">
</p>

### What only Kalyptra does

- **Your position is encrypted, and you choose who else reads it.** Each vault names its auditor on chain, before
  you deposit. You can also give an auditor or compliance provider of your choice read access that expires, and
  revoke it sooner. Neither can move funds. Nobody else reads your position, the curator included.
- **Your own minimum APY.** Set the lowest rate you accept. Vaults below it are marked, and a deposit into one is
  refused in the app before your wallet is asked. It is a check in your browser against the vault's public rate, not
  a contract rule.
- **Entry checks that can't leak.** A minimum deposit on an encrypted amount can't revert without telling everyone
  the amount was small. So under the minimum, the vault sends the whole amount back and keeps 0. Whether it counted
  is stored for you alone to decrypt.
- **Refusals that are public are the ones that leak nothing.** Not on a vault's allowlist, still in your lock, or
  no position: these revert with a named reason, because none of them reveals an amount.
- **Exit is never paused.** A curator can pause new deposits. Nothing can stop an exit once the lock ends.
- **The strategy is committed, not shown.** Each vault stores a hash of its strategy. The public sees buckets, the
  curator and auditor hold the detail. Here every strategy is a labelled mock.
- **Every on-chain number below is re-checked** by one script, with no keys and nothing to install.

### What the evidence shows

Each finding links to its transaction, and `node evidence/verify-gate.mjs` re-reads all of them.

1. **The gate is live and is this repository's code.** `KalyptraYieldGate` at
   [`0x4da3…1b7e`](https://testnet.bscscan.com/address/0x4da3608311408e4662ad9843364a87bca9411b7e) is an exact
   Sourcify match, creation and runtime ([Sourcify](https://sourcify.dev/server/v2/contract/97/0x4da3608311408e4662ad9843364a87bca9411b7e)).
   Its four vaults' terms, read from chain, equal the record. A test checks the app's catalogue equals the record too.
2. **Deposit amounts are not on chain.** The script searches every deposit's and exit's calldata, log topics and log
   data for the plaintext amount. 5, 100, 500 and 1,000 cUSDC and the 997.5 position are not there. As a control,
   the same search finds Ploutos's public 1,000 minimum in its `createVault`.
   One detail, found and stated: Zama's executor logs the vault's public minimum when it compares your deposit
   with it. The Ploutos deposit happened to equal that minimum, so the script skips that one public word and says so.
3. **A stranger is refused before any money moves.** A wallet not on Ploutos's allowlist tried to deposit:
   [reverted `NotEligible`](https://testnet.bscscan.com/tx/0xbe51adac03ac03ef4a524d3e6e3aedcb25bec681116bbd16f94a42f325c5dc00).
   Replayed today, the same call still fails with `NotEligible`.
4. **Under the minimum, all of it comes back.** 5 cUSDC into Hestia (minimum 10):
   [the deposit](https://testnet.bscscan.com/tx/0x0b8f2092b7453c1e3d03120814362c0a0d6f3dcb6eb646f9669d69ab4d3e5a6c)
   succeeded, refunded in full, and the wallet decrypted "did not count" and a position of 0.
5. **Locks hold, and end.** Exit from Hestia a minute after depositing:
   [reverted `Locked`](https://testnet.bscscan.com/tx/0x36743de789288d473ba8bb2bddc1f385840df1c0b2166277aacd9b4c698b9584).
   Exit from Hermes with no position: [reverted `NoPosition`](https://testnet.bscscan.com/tx/0xaa80dbce708810f43cc612077fd8c15667f5565360e11a50e290ee49d56ad9ad).
   Exit from Dokime, a proof vault with a 2-minute lock, 126 seconds after depositing:
   [paid out](https://testnet.bscscan.com/tx/0xc2270c65bbe171a2b2a8d2271a3136602fdd5ecc5960bed1d8d21fa0973a72de),
   and the position decrypted to 0. Two minutes of simulated yield rounds down to 0, which Slither flags and
   [docs/SLITHER.md](docs/SLITHER.md#kalyptrayieldgate-21-dec-2026-0-high-16-medium-2-low) explains.
6. **Fees and readers work as written.** 500 into Hestia decrypted to a position of 500. 1,000 into Ploutos
   decrypted to 997.5, after its 0.25% entry fee. Hestia's named auditor decrypted that wallet's position, 500, and
   the curator decrypted Hestia's reserve, 500. These decrypted values are recorded, not re-checkable without those
   wallets' keys. The rules behind them are in the contract tests.

### Every Zama feature it uses

| Zama feature | What the vaults do with it | Where |
|---|---|---|
| **Zama Protocol on BSC testnet** (`ZamaBscConfig`) | The gate reads the ACL, executor and KMS verifier for chain 97 from Zama's own config | [`KalyptraYieldGate.sol`](contracts/contracts/KalyptraYieldGate.sol) |
| **Encrypted inputs** (`externalEuint64`, `FHE.fromExternal`) | Deposits and reserve funding arrive encrypted in the browser for this gate and this wallet | `deposit`, `fundReserve` |
| **Encrypted arithmetic** (`FHE.add`, `sub`, `mul`, `div`) | Positions, entry and exit fees, and simulated yield are all computed on encrypted amounts | `deposit`, `_quote` |
| **Encrypted comparisons and branching** (`FHE.ge`, `le`, `eq`, `select`) | The minimum check, the position cap, and "pay yield only if the reserve covers it". No revert on a secret | `_ticketCheck`, `deposit`, `_quote`, `_settleExit` |
| **Access control** (`FHE.allow`, `allowThis`, `allowTransient`) | A position is readable by its owner and the vault's named auditor. A reserve by its curator. The token gets one-transaction access | `_setPosition`, `_setReserve` |
| **ERC-7984 confidential token** (Zama's official cUSDC wrapper) | Deposits move with `confidentialTransferFrom` under a 10-minute operator. Exits and refunds with `confidentialTransfer` | the gate and [`LiveGate.tsx`](app/src/components/LiveGate.tsx) |
| **Browser encryption** (`useEncrypt`) | The deposit amount is encrypted before the transaction is built | `LiveDepositSheet` |
| **User decryption** (`useGrantPermit`, `useDecryptValues`) | You decrypt your own position with a permit only your wallet can sign. A vault's auditor decrypts positions in that vault | Portfolio, the auditor view |
| **Delegated decryption** (ACL `delegateForUserDecryption`, `useDelegateDecryption`, `useRevokeDelegation`, `useDelegatedDecryptValues`) | You give an auditor you pick read access to your positions, with an expiry, and can revoke it. They can never move funds | Portfolio: Share read access, Read a position shared with you |

### Measured

Gas for each step of the 20 Dec run, read from the receipts.

<!-- gate-measured:start (written by evidence/verify-gate.mjs --readme; do not edit by hand) -->
| Action | Result | Gas used | Transaction |
|---|---|---:|---|
| Deploy the gate | succeeded | 4,020,993 | [0x56e64d5b…](https://testnet.bscscan.com/tx/0x56e64d5b56812f966557af1a3060ba8268ff2296ecfa87867bc885e29a42956a) |
| Create a vault (Ploutos) | succeeded | 328,239 | [0x0de48869…](https://testnet.bscscan.com/tx/0x0de488697f0167ee020bbaa3273a6d4b8802b4fa5d83db111a4403aa06978b46) |
| Fund a reserve (Ploutos) | succeeded | 668,173 | [0xf0344cae…](https://testnet.bscscan.com/tx/0xf0344caef5caa5d7e645e4172c0a49bae0b98b4429eecdd91aeb19cbbcb07ff7) |
| Deposit, encrypted (Hestia, 500) | succeeded | 1,400,478 | [0xee858804…](https://testnet.bscscan.com/tx/0xee85880484fdeec13278dcba2177794e512869bb589d77001f57925925328450) |
| Deposit with entry fee (Ploutos, 1,000) | succeeded | 1,465,975 | [0xd8387ca9…](https://testnet.bscscan.com/tx/0xd8387ca9646cca89482c13d303a4cb10ed268824f95881171840f45fa71714d7) |
| Deposit under the minimum: sent back | succeeded | 1,463,693 | [0x0b8f2092…](https://testnet.bscscan.com/tx/0x0b8f2092b7453c1e3d03120814362c0a0d6f3dcb6eb646f9669d69ab4d3e5a6c) |
| Refused: not on the approved list | reverted | 35,859 | [0xbe51adac…](https://testnet.bscscan.com/tx/0xbe51adac03ac03ef4a524d3e6e3aedcb25bec681116bbd16f94a42f325c5dc00) |
| Refused: exit before the lock | reverted | 31,349 | [0x36743de7…](https://testnet.bscscan.com/tx/0x36743de789288d473ba8bb2bddc1f385840df1c0b2166277aacd9b4c698b9584) |
| Exit after the lock (Dokime) | succeeded | 913,597 | [0xc2270c65…](https://testnet.bscscan.com/tx/0xc2270c65bbe171a2b2a8d2271a3136602fdd5ecc5960bed1d8d21fa0973a72de) |

On-chain checks by `node evidence/verify-gate.mjs`: **60 passed, 0 failed** (2026-12-21).
<!-- gate-measured:end -->

### Check it yourself in 90 seconds

1. Open the app with the **[sample account](https://kalyptra-app.vercel.app/app/?sample=1)**. It runs every check
   and all the maths of the gate in your browser, with no wallet, and is labelled "Sample · nothing on-chain".
2. Open the **[500 cUSDC deposit](https://testnet.bscscan.com/tx/0xee85880484fdeec13278dcba2177794e512869bb589d77001f57925925328450#eventlog)**
   on BscScan and read it: a vault id, an address and encrypted handles. No 500 anywhere.
3. Run the checks. You need Node 22, no keys and no installs:

   ```bash
   git clone https://github.com/kaizen-builds/kalyptra && cd kalyptra
   node evidence/verify-gate.mjs
   ```

   It prints each check and ends with `N passed, 0 failed`, or prints each `FAIL` and exits 1. What every part
   checks: [docs/verify.md](docs/verify.md).

### For the judges

| Judged on | Where to see it |
|---|---|
| **Use case:** what becomes possible when financial data stays confidential | Yield vaults where the size of each position is private, with a named auditor and entry rules that work on encrypted amounts. On a public chain every vault position is a public number. [How it works](#how-it-works) |
| **Confidentiality design:** what stays encrypted and who can decrypt it | [Who can read what](#who-can-read-what), findings 2 to 4 above, and [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md) (key trust, inference risks, the token owner's powers) |
| **Functionality:** the full application on BNB Smart Chain testnet | The gate, its 4 vaults and the 8 run transactions re-checked by `node evidence/verify-gate.mjs`, and daily by the [On-chain proof](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml) workflow. The [app](https://kalyptra-app.vercel.app/app/) deposits and exits on testnet with a browser wallet |
| **User experience:** encrypted state made simple | Three pages: Vaults, Portfolio, Evidence. Each vault card shows risk, lock and who may enter, with the APY marked Simulated. Simple and Pro views on each vault. A short intro, with Skip. The sample account needs no wallet |
| **Mainnet readiness:** clean, tested, documented code and a path to production | Both contracts verified on Sourcify, 29 contract tests and 72 app tests, Slither in CI ([docs/SLITHER.md](docs/SLITHER.md)), [docs/YIELD_GATE.md](docs/YIELD_GATE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRODUCTION.md](docs/PRODUCTION.md) |

### How it runs

Your browser talks to the contracts directly, with no Kalyptra server in between. Amounts are encrypted in the
browser with Zama's SDK. The contracts compute on them while encrypted. Zama's coprocessors and threshold KMS run
the FHE work off chain, and Zama's relayer carries decryption requests. No single party can decrypt alone.

```
browser (React + wagmi + @zama-fhe/react-sdk)
  │  amounts leave only as encrypted handles
  ▼
BSC testnet:  USDCMock ──shield──▶ cUSDCMock (ERC-7984, Zama's official wrapper)
                                       ▲
                     KalyptraYieldGate (vaults · entry checks · simulated yield · exit)
                     KalyptraVault     (private payments, the first contract)
  Zama Protocol: ACL · FHEVMExecutor · InputVerifier · KMSVerifier
  off chain: coprocessors + threshold KMS, through relayer.testnet.zama.org
```

## Live on BSC testnet

| Contract | Address | What it is |
|---|---|---|
| USDCMock | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | Public test USDC (Zama's, 6 decimals) |
| cUSDCMock | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama's official ERC-7984 wrapper for it ([Sourcify](https://sourcify.dev/server/v2/contract/97/0xbD875FBC6048461f703691793049Da082CeF9e78)) |
| KalyptraYieldGate | [`0x4da3608311408e4662ad9843364a87bca9411b7e`](https://testnet.bscscan.com/address/0x4da3608311408e4662ad9843364a87bca9411b7e) | The vaults, from this repository ([Sourcify](https://sourcify.dev/server/v2/contract/97/0x4da3608311408e4662ad9843364a87bca9411b7e), exact match) |
| KalyptraVault | [`0x2f1456db5efacefbd4977c031dd919df8b0e0e27`](https://testnet.bscscan.com/address/0x2f1456db5efacefbd4977c031dd919df8b0e0e27) | Private payments, the first contract ([Sourcify](https://sourcify.dev/server/v2/contract/97/0x2f1456db5efacefbd4977c031dd919df8b0e0e27), exact match) |

The vaults on chain. Terms are public; amounts are not.

| Vault | Risk | Lock | Simulated APY | Fees in / out | Minimum | Entry | Auditor |
|---|---|---|---:|---|---:|---|---|
| Hestia (0) | Low | 1 day | 4.80% | 0% / 0.10% | 10 | Open to all | Demo auditor |
| Ploutos (1) | Medium | 30 days | 9.50% | 0.25% / 0.50% | 1,000 | Approved only | Demo auditor |
| Hermes (2) | High | 7 days | 14% | 0.10% / 0.30% | 250 | Approved only | None |
| Dokime (3) | Low | 2 minutes | 14% | 0% / 0.10% | 10 | Open to all | Demo auditor |

Dokime is a proof vault, there so an exit after the lock could be shown in minutes. It is not in the app. The demo
auditor is a testnet wallet whose key is held outside this repository.

The only source of truth for addresses and hashes is
[`contracts/deployments/yield-gate.json`](contracts/deployments/yield-gate.json) for the vaults and
[`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json) for payments. Trust no other
Kalyptra address.

### The vault run, 20 Dec 2026

Run with [`app/scripts/gate-live-run.mjs`](app/scripts/gate-live-run.mjs): Zama's official SDK and the same calls
as the app's buttons, from a fresh wallet
[`0xB654…eE05`](https://testnet.bscscan.com/address/0xB654dE433Cb176293A9c0bFA5D2A7Cb61959eE05) and a stranger
[`0xeCc6…3f2E`](https://testnet.bscscan.com/address/0xeCc6e39f32cbCaAAF5B69fee7087a6fe49063f2E).

| Step | Result | Transaction |
|---|---|---|
| Stranger deposits into gated Ploutos | reverts `NotEligible` | [`0xbe51…dc00`](https://testnet.bscscan.com/tx/0xbe51adac03ac03ef4a524d3e6e3aedcb25bec681116bbd16f94a42f325c5dc00) |
| 5 into Hestia, minimum 10 | refunded in full; wallet decrypted "did not count", position **0** | [`0x0b8f…5a6c`](https://testnet.bscscan.com/tx/0x0b8f2092b7453c1e3d03120814362c0a0d6f3dcb6eb646f9669d69ab4d3e5a6c) |
| 500 into Hestia | position decrypted **500** | [`0xee85…8450`](https://testnet.bscscan.com/tx/0xee85880484fdeec13278dcba2177794e512869bb589d77001f57925925328450) |
| 1,000 into Ploutos | position decrypted **997.5**, after the 0.25% entry fee | [`0xd838…14d7`](https://testnet.bscscan.com/tx/0xd8387ca9646cca89482c13d303a4cb10ed268824f95881171840f45fa71714d7) |
| Hestia's auditor reads that position | decrypted **500** | off chain, with the auditor's permit |
| Curator reads Hestia's reserve | decrypted **500** | off chain, with the curator's permit |
| Exit Hestia inside the 1-day lock | reverts `Locked` | [`0x3674…9584`](https://testnet.bscscan.com/tx/0x36743de789288d473ba8bb2bddc1f385840df1c0b2166277aacd9b4c698b9584) |
| Exit Hermes with no position | reverts `NoPosition` | [`0xaa80…d9ad`](https://testnet.bscscan.com/tx/0xaa80dbce708810f43cc612077fd8c15667f5565360e11a50e290ee49d56ad9ad) |
| 100 into Dokime, 2-minute lock | deposited | [`0x64be…f8f6`](https://testnet.bscscan.com/tx/0x64be6b8e6ffdc3c5388645d12e8e17bcaafe4cf29efd060459bc1b7a4e68f8f6) |
| Exit Dokime after the lock | principal back, minus 0.10%. Two minutes of simulated yield rounds to 0 ([why](docs/SLITHER.md#kalyptrayieldgate-21-dec-2026-0-high-16-medium-2-low)). Position decrypted **0** | [`0xc227…2de`](https://testnet.bscscan.com/tx/0xc2270c65bbe171a2b2a8d2271a3136602fdd5ecc5960bed1d8d21fa0973a72de) |

### The planned route, checked: Venus on testnet, 21 Dec 2026

A test wallet supplied 100 plain test USDT to Venus's vUSDT market on BSC testnet and redeemed it in full
([supply](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4) ·
[redeem](https://testnet.bscscan.com/tx/0xe90045ebb7f78fca64b2c831d41622541e97a8330e89e33933201135a30abea5)).
The testnet supply rate was 0%, and the gate is **not** connected to Venus: it cannot send encrypted cUSDC to a public
market. Addresses from Venus's own repository; re-checked by `verify-gate.mjs`. [docs/STRATEGIES.md](docs/STRATEGIES.md)

### In the app, with a browser wallet, 21 Dec 2026

The app itself, run in Chromium against BSC testnet, on desktop (1280 px) and on a phone-sized screen (390 px), each
with a fresh wallet. The wallet is a test harness: an injected browser wallet that signs in Node with a key kept outside
this repository. The app sees an ordinary browser wallet. It is not MetaMask itself.

| Step, in the app | Desktop wallet [`0xF0e2…72Ae`](https://testnet.bscscan.com/address/0xF0e2EBE14b7e8F8b74C6f5A982D647BA6fD072Ae) | Phone wallet [`0x6259…CC1B`](https://testnet.bscscan.com/address/0x625908eAF1df8873346D0E81cdB77dD41f58CC1B) |
|---|---|---|
| Get test USDC | [`0x4281…154e`](https://testnet.bscscan.com/tx/0x4281224e09ca5eaede46511e1fc3decb7c13fbc5396c303e9e6a08bec9c2154e) | [`0x3a26…7b70`](https://testnet.bscscan.com/tx/0x3a26cc2353423e44e485e2993b08e0fed121e4929090872a1949a3859fdc7b70) |
| Deposit into gated Ploutos | refused `NotEligible`, shown in plain words | refused `NotEligible`, no transaction, no gas |
| Shield into private cUSDC | [approve](https://testnet.bscscan.com/tx/0xcb6592a2482c61ae411f5db8d6393da42451fff9e9f3bdb4659d7bc971db70f8) · [shield](https://testnet.bscscan.com/tx/0x5fc474267fd24bc8e810406478e02a1302ea2be2b1da23b08da4d1da4c053731) | [approve](https://testnet.bscscan.com/tx/0x3484e5fdb9c8e0bf078a660b67dd80e8c3601a01231b26386ab2bf08c3b2fd05) · [shield](https://testnet.bscscan.com/tx/0xc6bc8a94d128471ee09d40499cb13ccb2310891aaf4b9d1cdc65d12391ca2f46) |
| Allow the gate for 10 minutes | [`0x137e…92ab`](https://testnet.bscscan.com/tx/0x137ed01d7ff5562309ebfae9e5f216bdeae154acaac9743df0137f6a320e92ab), and again after it expired: [`0x0e36…4c4c`](https://testnet.bscscan.com/tx/0x0e3685cc3ccdb399a266a0095e938515e295b837b669f4017fb7209509d24c4c) | [`0x9dda…764a`](https://testnet.bscscan.com/tx/0x9ddaeea8ee81450266250ea318968b32fbaeffec94016cf0d4cab0bf9734764a) |
| Encrypted deposit into Hestia | 100: [`0x8841…545d`](https://testnet.bscscan.com/tx/0x88417aaedcf78af1ce806d723472187095169ba54daa3fb5a3c1afbe6252545d), then 50: [`0x8636…7d3`](https://testnet.bscscan.com/tx/0x86368c6462ef3e46c897dc4265f81b5a37ca0c715898cbea27bec10a47ad27d3), then 20: [`0x7eb8…3e4c`](https://testnet.bscscan.com/tx/0x7eb8de05244a70faf5c264c2bca31e20645dd888d2ab16fba44097b299643e4c) | 25: [`0x7249…26d5`](https://testnet.bscscan.com/tx/0x7249697cc84375d4ce001c2a294994b19122577ab413ac36a448e6f6dc9326d5) |
| The amount in the deposit's calldata | not found | not found |
| Exit inside the lock | refused `Locked`, no gas | refused `Locked`, no gas |
| Portfolio, after a permit | position decrypted **170** (100 + 50 + 20) | position decrypted **25** |
| Portfolio activity, when the public RPC refuses event reads | the deposit listed from this browser, with its BscScan link | |

What this run found, and what was fixed before this preview: refusals showed raw revert hex, a refused deposit asked
for an operator approval first (that is the desktop approval above, sent before the fix), and the activity list could
hang on public RPCs. Exit after the 1-day lock and the demo auditor's view are **not** yet run in the app: the lock has
not ended, and the demo auditor's key is not on this machine. Two later deposits of 5 cUSDC from the desktop wallet
were under Hestia's 10 minimum: the gate sent them back and the position stayed at 170.

### Auditor access that expires and can be revoked, 21 Dec 2026

The desktop wallet shared read access to its positions with the phone wallet, acting as an auditor, through Zama's
ACL. The gate contract is unchanged. The same flow ran from a script and in the app on both screen sizes.

| Step | Script | App, desktop | App, phone |
|---|---|---|---|
| Auditor reads before any grant | refused | refused | refused |
| Holder grants access (2 hours by script, 1 day in the app) | [`0x47a0…51b0`](https://testnet.bscscan.com/tx/0x47a04c5f1a451107616b000b0734002223762fa10472266680c65d1c725a51b0) | [`0x41e0…a217`](https://testnet.bscscan.com/tx/0x41e02d81fc6ae4ee680757cd3e85c3960a5b2cd9f7b75dda88d26b256a92a217) | [`0x4f99…098e`](https://testnet.bscscan.com/tx/0x4f9917a670277ec3584fc8dc3f3d537566f7f9c6468282d982b54c7cd2c4098e) |
| Auditor decrypts the holder's Hestia position | **170** | **170** | **170** |
| Holder revokes | [`0xf214…c37d`](https://testnet.bscscan.com/tx/0xf214e93b73356d842b2ca7e5d41c9ef28be909491efa60440d421e781e443c7d) | [`0xec9c…ad6c`](https://testnet.bscscan.com/tx/0xec9cfaa9cb80059fcf888e4caad67b7ddb58a2aecfaa528574540298698dad6c) | [`0xc82a…b1d1`](https://testnet.bscscan.com/tx/0xc82acb64c8c006de2d600cbc71026f1436d3c7252965d16cd6303233c945b1d1) |
| Auditor reads after revoke | refused | refused | refused |

Not tested: an access that runs out on its own. The shortest expiry Zama allows is one hour, and no run waited for
one to end. Record: [contracts/deployments/delegation-testnet.json](contracts/deployments/delegation-testnet.json).

## Who can read what

| What | Encrypted? | Who can read it |
|---|---|---|
| Your position in a vault | Yes | You, the vault's named auditor if it has one, and any auditor you share with until it expires or you revoke it |
| Whether your last deposit counted | Yes | Only you |
| A vault's reserve | Yes | Its curator |
| A vault's total deposits | Not published | Nobody: the gate keeps no public total |
| Vault terms: rate, lock, fees, minimum, allowlist rule, auditor | No | Everyone, before you deposit |
| That you deposited or exited, which vault, when; the depositor count | No | Everyone: amounts are hidden, not who |
| Adding funds to cUSDC and cashing out | No | Everyone: privacy lives between the two |

**Can't someone work out the amount anyway?** Sometimes, and Kalyptra says where. If you shield exactly 1,000 and
deposit a minute later, those two public facts tell a story. A depositor count that moves after your deposit says
you are in, not how much. [All the inference risks, stated](docs/CONFIDENTIALITY.md#inference-and-disclosure-risks-stated-not-hidden).

## How it works

**KalyptraYieldGate** ([`contracts/contracts/KalyptraYieldGate.sol`](contracts/contracts/KalyptraYieldGate.sol))
holds many vaults. A curator creates each one with public terms and a hash of its strategy, then funds its reserve
with an encrypted amount.

- **Deposit.** The amount arrives encrypted. The gate moves it with a time-limited operator, checks it against the
  minimum under encryption, sends it all back if it is short, takes the entry fee, and adds the rest to your
  encrypted position. Every deposit restarts your lock.
- **Exit.** After the lock, you leave with your whole position, plus simulated yield at the vault's rate for the
  time held, capped at a year, minus the exit fee. Yield is paid only if the reserve covers it, else 0. Exit has no
  pause switch.
- **Refusals.** Gated vault and you are not on the list: `NotEligible`. Inside the lock: `Locked`. Nothing to exit:
  `NoPosition`. Paused for deposits: `VaultPaused`. None of these reveals an amount.

Every rule and number: [docs/YIELD_GATE.md](docs/YIELD_GATE.md).

## Private payments, the first contract

Before the vaults, Kalyptra was built as private payments: send, payroll, claim links and proof of funds, on
`KalyptraVault`. That contract is still live and re-checked daily. The app now shows the vaults only.

### What the payments contract does

- **It hides amounts, and says plainly what it does not hide.** Addresses, timing, and the amounts you add or cash
  out are public. Every screen and every doc says so. [Who can read what](#who-can-read-what)
- **A short balance pays zero, never a part.** Each salary is compared with the vault balance under encryption.
  Anyone the vault can't cover gets 0, so nobody is ever silently paid half.
- **Claim links can't be stolen from the mempool.** Each link carries a one-time key that signs the claim for the
  claimer's own wallet. Someone who copies the secret from a pending transaction can't redirect the money.
- **A proof of funds reveals one bit, and the answer can't be gamed.** "Do you hold at least X?" is computed on
  encrypted data. Only yes or no is made public, and the money stays locked until the proof expires.
- **There is no backend.** Amounts are encrypted in your browser before they leave it, and the payroll CSV never
  leaves the browser at all.
- **Every on-chain number below is re-checked** by one script, with no keys and nothing to install.

### What the payments evidence shows

Each finding links to its transaction or to the check that re-reads it.

1. **The full loop works on the real Zama Protocol.** The vault's deploy and 12 transactions on BSC testnet, from
   minting test USDC to cashing out, all succeeded and did what the record says, read from their own logs.
   [The full loop](#the-full-loop-18-dec-2026)
2. **Hidden amounts are not on chain.** The script searches each private transaction's calldata, every log topic and
   every log's data for the plaintext amount. 25, 600, 100, 150 and 50 USDC are not there. As a control, the same
   search finds 1,000 USDC in the mint and the shield, 10 USDC in the cash out and the 300 USDC proof threshold,
   which are public by design.
3. **The explorer shows who and when, not how much.**

   | | A public USDC transfer ([mint](https://testnet.bscscan.com/tx/0xf7952f33a0ec56593d9684297aa9256f3f5e6f3e9cd2312bb64e33aa55802dca#eventlog)) | A Kalyptra private send ([send](https://testnet.bscscan.com/tx/0x466d745696aa649f89d497874762178f0173901100a5d388ca4923472299cabd#eventlog)) |
   |---|---|---|
   | Event | `Transfer(from, to, value)` | `ConfidentialTransfer(from, to, amount)` |
   | From, to | visible | visible |
   | Amount | `1000000000`, which is 1,000 USDC | `0x5a223cfa64b9…`, an encrypted handle |

4. **Each person reads only their own amount.** Each wallet decrypted with its own permit during the run: the
   recipient read 25, then 125 after payroll, then 175 after the claim, and the second employee read 150. These
   values are recorded, not re-checkable without those wallets. The permission rules themselves are tested,
   including "a third party cannot decrypt someone else's vault balance".
5. **A proof of funds reveals one bit.** Proof #0, "at least 300 USDC" over a vault holding 350, reads **YES** on
   chain today. The balance was never published, and the vault stored the answer only after checking Zama's KMS
   signatures on it.
6. **The deployed vault is this repository's code.** Sourcify reports an exact match, creation and runtime, for
   [`0x2f14…0e27`](https://sourcify.dev/server/v2/contract/97/0x2f1456db5efacefbd4977c031dd919df8b0e0e27). A
   local build is byte-identical apart from the token address set at deploy.
7. **Permissions end on their own.** The vault's permission to move the run's cUSDC expired without anyone revoking
   it. The run used the app's 10-minute window, and the script checks both the window and that it has passed.
8. **Static analysis found nothing high, and the rest is triaged.** Slither runs in CI: 0 high-impact findings.
   Each medium finding is explained, and the two worth changing are written up for a reviewed v2.
   [docs/SLITHER.md](docs/SLITHER.md)

### Every Zama feature the payments contract uses

| Zama feature | What Kalyptra does with it | Where |
|---|---|---|
| **Zama Protocol on BSC testnet** (`ZamaBscConfig`) | The vault reads the ACL, executor and KMS verifier addresses for chain 97 from Zama's own config | [`KalyptraVault.sol`](contracts/contracts/KalyptraVault.sol) |
| **Encrypted inputs** (`externalEuint64`, `FHE.fromExternal`) | Every amount sent to the vault is encrypted in the browser for that vault and that wallet, then checked on chain. It can't be replayed elsewhere | `deposit`, `withdraw`, `runPayroll`, `createClaim` |
| **Encrypted arithmetic and comparisons** (`FHE.add`, `sub`, `le`, `ge`, `eq`) | Vault balances go up and down while encrypted. Payroll compares each salary with the balance without decrypting either | `runPayroll`, `withdraw`, `createClaim`, `createProof` |
| **Encrypted branching** (`FHE.select`) | The only way to branch on a secret. A short balance pays 0, never a part | `withdraw`, `runPayroll`, `createClaim` |
| **Access control** (`FHE.allow`, `allowThis`, `allowTransient`) | A salary is readable by the employer and that employee only. A vault balance by its owner only. The token gets access for one transaction | `runPayroll`, `claim`, `_setVaultBalance` |
| **Public decryption** (`FHE.makePubliclyDecryptable`, `FHE.checkSignatures`) | Exactly one value is ever made public: a proof's yes or no. The vault stores it only with valid KMS signatures | `createProof`, `revealProof` |
| **ERC-7984 confidential token** (Zama's official cUSDC wrapper) | Encrypted balances and transfers, `confidentialTransferFrom` with a time-limited operator, adding funds and cashing out | the vault and [`Live.tsx`](app/src/components/Live.tsx) |
| **Browser encryption** (`useEncrypt`) | Amounts are encrypted before any transaction is built | `useVaultFunding` in `Live.tsx` |
| **User decryption** (`useGrantPermit`, `useConfidentialBalance`, `useDecryptValues`) | You sign a permit once and your browser decrypts your balance. Nobody else can use that permit | Home, Send, the vault step |
| **Public decryption through the relayer** (`useDecryptPublicValues`) | Fetches a proof's answer and its KMS proof, which the vault then checks | Prove |
| **Add funds and cash out** (`useShield`, `useUnshield`) | Wraps USDC into cUSDC, and back. Cashing out includes Zama's public decryption of the amount | Home |
| **Confidential token registry** | cUSDCMock is the registry's token for USDCMock. The script checks its `underlying()` on chain | [`evidence/verify.mjs`](evidence/verify.mjs) |

### Measured, payments

Gas for each step of the 18 Dec live run, read from the receipts. The full loop, from minting to cashing out, took
2 min 3 s of chain time.

<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->
| Action | Gas used | Transaction |
|---|---:|---|
| Get test USDC (mint) | 52,575 | [0xf7952f33…](https://testnet.bscscan.com/tx/0xf7952f33a0ec56593d9684297aa9256f3f5e6f3e9cd2312bb64e33aa55802dca) |
| Add: wrap into cUSDC | 374,961 | [0x11acb503…](https://testnet.bscscan.com/tx/0x11acb50365c7f7b3b89126f1c8b3f10a77afca33e6f9eb23eafd7366b24717e0) |
| Private send | 581,914 | [0x466d7456…](https://testnet.bscscan.com/tx/0x466d745696aa649f89d497874762178f0173901100a5d388ca4923472299cabd) |
| Allow the vault for 10 minutes | 51,210 | [0x99156d87…](https://testnet.bscscan.com/tx/0x99156d87c35ad02604abce70ea6a270e68a7f6e4085d064b4df70f185d0b7473) |
| Move into the vault | 690,471 | [0x18e71f37…](https://testnet.bscscan.com/tx/0x18e71f373e67d91a398b691d887aebc4bd73b9e66314154cc94c33393ffd2cc5) |
| Payroll, 2 people | 1,483,230 | [0x9d2dc8ef…](https://testnet.bscscan.com/tx/0x9d2dc8efa3b501d9e374ec8149f6a372cf3bd8b7ce22eb412b24d05d62ea9e17) |
| Create a claim link | 1,091,020 | [0x057cf076…](https://testnet.bscscan.com/tx/0x057cf07662eeeaa9cbb5a3f6265679f3e7f3de4cbfabe4629ea528c254a6429d) |
| Claim a link | 459,133 | [0x58de468d…](https://testnet.bscscan.com/tx/0x58de468dcc1612d07a33c50c558a20c1510e2511fd695b0fa52d2a7e4c60a393) |
| Create a proof | 297,913 | [0x47aaf217…](https://testnet.bscscan.com/tx/0x47aaf2172d7ae86dc1955850cfcb2f7d4d690effc63cac55879c62a2680a1a80) |
| Reveal the proof's answer | 391,345 | [0x467df6a8…](https://testnet.bscscan.com/tx/0x467df6a8b4dd4656f2d9d5345574acde2f152cc669dd2fdd21be59780e5aa653) |
| Cash out (final step) | 415,594 | [0xc7cb7275…](https://testnet.bscscan.com/tx/0xc7cb7275cbf5279b109a7901ac8a5c9acc37b41353f908fcb563bbcedd4e1497) |

On-chain checks by `node evidence/verify.mjs`: **55 passed, 0 failed** (2026-12-18).
<!-- measured:end -->

### The full loop, 18 Dec 2026

Every step ran against the real Zama Protocol, from three fresh test wallets, with
[`app/scripts/live-run.mjs`](app/scripts/live-run.mjs): Zama's official SDK and the same contract calls as the app's
buttons. The decrypted values were read with each wallet's own permit. The wallets:
employer [`0x830B…16a6`](https://testnet.bscscan.com/address/0x830B33460dFBa6105A1753a5B7B8bD5DF39216a6) (deployed
the vault and paid), employee B [`0xe742…e20E`](https://testnet.bscscan.com/address/0xe742EAbadcC8F343644a1a8253BDE0dad916e20E)
(got the send, a salary and the claim link) and employee C
[`0x5c97…2c3e`](https://testnet.bscscan.com/address/0x5c97F8bAB14276D7a4291212664a0AbaE5842c3e) (got a salary).

| Step | Result | Transaction |
|---|---|---|
| Deploy KalyptraVault | 18,029 bytes, block 149,243,512 | [`0x30aa…0c9e`](https://testnet.bscscan.com/tx/0x30aa31066e417b1c613a0544432982b43084753e784560248c04526532940c9e) |
| Get 1,000 test USDC, approve | public, as designed | [mint](https://testnet.bscscan.com/tx/0xf7952f33a0ec56593d9684297aa9256f3f5e6f3e9cd2312bb64e33aa55802dca) · [approve](https://testnet.bscscan.com/tx/0xc74de8ca7035bc89dd164b6b66b540f21c53598192ca4a20b744ee30787bef2a) |
| Add 1,000 to the private balance | owner decrypted **1,000** | [`0x11ac…17e0`](https://testnet.bscscan.com/tx/0x11acb50365c7f7b3b89126f1c8b3f10a77afca33e6f9eb23eafd7366b24717e0) |
| Private send of 25 | recipient decrypted **25**; not on the explorer | [`0x466d…cabd`](https://testnet.bscscan.com/tx/0x466d745696aa649f89d497874762178f0173901100a5d388ca4923472299cabd) |
| Allow the vault, move 600 in | vault decrypted **600** | [allow](https://testnet.bscscan.com/tx/0x99156d87c35ad02604abce70ea6a270e68a7f6e4085d064b4df70f185d0b7473) · [move in](https://testnet.bscscan.com/tx/0x18e71f373e67d91a398b691d887aebc4bd73b9e66314154cc94c33393ffd2cc5) |
| Payroll: 100 and 150 | employees decrypted **125** (25 + 100) and **150** | [`0x9d2d…9e17`](https://testnet.bscscan.com/tx/0x9d2dc8efa3b501d9e374ec8149f6a372cf3bd8b7ce22eb412b24d05d62ea9e17) |
| Claim link of 50, locked to one wallet and signed | claimed; that wallet decrypted **175** | [create](https://testnet.bscscan.com/tx/0x057cf07662eeeaa9cbb5a3f6265679f3e7f3de4cbfabe4629ea528c254a6429d) · [claim](https://testnet.bscscan.com/tx/0x58de468dcc1612d07a33c50c558a20c1510e2511fd695b0fa52d2a7e4c60a393) |
| Proof: at least 300, over a vault of 350 | **YES** on chain; the balance never shown | [create](https://testnet.bscscan.com/tx/0x47aaf2172d7ae86dc1955850cfcb2f7d4d690effc63cac55879c62a2680a1a80) · [reveal](https://testnet.bscscan.com/tx/0x467df6a8b4dd4656f2d9d5345574acde2f152cc669dd2fdd21be59780e5aa653) |
| Cash out 10 | back to public USDC, amount public | [`0xc7cb…1497`](https://testnet.bscscan.com/tx/0xc7cb7275cbf5279b109a7901ac8a5c9acc37b41353f908fcb563bbcedd4e1497) |

### How payments work

**Private balance and send** use no Kalyptra contract. You add USDC to Zama's cUSDC wrapper (the amount added is
public), decrypt your balance with a permit only your wallet can sign, and send with the amount encrypted. The
official token never reverts on a short balance: it moves the whole amount or nothing. So the app asks you to
reveal your balance before you send.

**KalyptraVault** ([`contracts/contracts/KalyptraVault.sol`](contracts/contracts/KalyptraVault.sol)) adds the
three things a plain token can't do:

- **Payroll.** You move money into your vault balance once. `runPayroll` then pays up to 20 people from it. Each
  salary is encrypted in your browser and paid with `FHE.select(FHE.le(salary, balance), salary, 0)`, so a short
  balance pays 0, never a part. Each salary is readable by you and that person only. The run id comes from the
  list and its pay period, and the vault accepts each id once, so pressing twice pays once. You can take money
  back out of the vault at any time, unless a proof of funds has it locked.
- **Claim links.** The amount sits in escrow behind a secret that lives after the `#` in the link, which browsers
  never send to a server. A claim must be signed by the link's one-time key for the claimer's own wallet, or come
  from the one wallet the link is locked to. After expiry the sender pastes the link to take the money back.
- **Proof of funds.** `createProof` computes `vault balance ≥ threshold` on encrypted data and makes only that one
  bit publicly decryptable. Your vault money is locked until the proof expires, so you can't prove and then move it.
  `revealProof` stores the answer only with valid KMS signatures.

Design decisions, FHE constraints and the threat model: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it yourself

Node ≥ 22.23.4, npm ≥ 10.

```bash
node evidence/verify-gate.mjs            # every vault claim above, re-checked (no keys, no install)
node evidence/verify-gate.mjs --readme   # ...and rewrite the vaults' Measured table from the receipts
node evidence/verify.mjs                 # the same for private payments
node evidence/verify.mjs --readme        # ...and rewrite the payments' Measured table
cd app && npm install && node scripts/probe.mjs   # ACL matrix and 10 refusals, live (no keys, no gas)

cd app && npm install && npm run dev     # the app; Sample mode needs nothing else
cd app && npm test                       # 68 unit tests: vault maths, terms and strategy hashes against the deployment record, receipts, errors, script constants

cd contracts && npm install && npm test  # 29 tests on the cleartext FHEVM: 11 for the gate, 18 for payments
cd contracts && npm run test:coverage    # coverage (93% of KalyptraVault's lines)

bash scripts/build-site.sh               # the whole website as Vercel builds it, into site-dist/
```

Static analysis: [docs/SLITHER.md](docs/SLITHER.md).

### Do the whole run yourself

[`app/scripts/live-run.mjs`](app/scripts/live-run.mjs) deploys a fresh vault and runs every step above in about
two minutes. It is how the current vault and record were made.

1. `cd app && npm install`.
2. Make three test wallets and write their keys to a file **outside the repository**:
   `{"employer":{"key":"0x…"},"employeeB":{"key":"0x…"},"employeeC":{"key":"0x…"}}`.
3. Send the employer about 0.01 tBNB. The script passes some to employee B for the claim.
4. Run it. Progress is saved after every step, so a rerun resumes instead of paying twice:

   ```bash
   KEYS_FILE=/path/to/keys.json STATE_FILE=/path/to/state.json node app/scripts/live-run.mjs
   ```

It rewrites `contracts/deployments/bsc-testnet.json` with your vault and transactions, which
`node evidence/verify.mjs` then checks. To point the app at your vault, set `VITE_KALYPTRA_VAULT_ADDRESS` in
`app/.env`. Behind an HTTPS proxy, add `NODE_USE_ENV_PROXY=1`. Zama's SDK also reads
`ethereum-sepolia-rpc.publicnode.com` to check its keys. No key or secret belongs in this repository
([SECURITY.md](SECURITY.md)).

The vault tests run against `MockConfidentialToken`, which moves `min(requested, balance)` on a short balance.
The official token moves all or nothing. The vault is correct under both, and aligning the mock is listed for review
([docs/PRODUCTION.md](docs/PRODUCTION.md), R4).

## Limits

Testnet only, unaudited, test tokens with no value. Every vault strategy is a mock and nothing is invested: the
APY is simulated and paid from reserves the curator funds. The demo auditor's key is held by the team, so the
auditor read could be shown; a real auditor holds their own. Privacy rests on Zama's threshold KMS and coprocessors, and on
the relayer being up. ERC-7984 is a draft standard, and its operators can move any amount until they expire, so
the app asks for 10 minutes and says so. What stands between Kalyptra and mainnet, and four changes that need an
independent review first: [docs/PRODUCTION.md](docs/PRODUCTION.md).

## Submission

BNB Privacy Hackathon, Zama track. Deadline **15 Jan 2027, 23:59 UTC** on HackQuest.

| Required | Where |
|---|---|
| Codebase | this repository |
| App website | <https://kalyptra-app.vercel.app> |
| Video pitch (3 minutes) | to record; script in [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) |
| X thread or article | to publish; draft in [docs/X_THREAD.md](docs/X_THREAD.md) |

## Repository

| Path | What is there |
|---|---|
| `contracts/` | `KalyptraYieldGate.sol` (vaults) and `KalyptraVault.sol` (payments), their tests (`test/`), deploy modules and the deployment records (`deployments/yield-gate.json`, `deployments/bsc-testnet.json`) |
| `app/` | The app: React, Vite, wagmi and Zama's React SDK; Vaults, Portfolio, Evidence; a sample account and testnet. `scripts/gate-live-run.mjs` and `scripts/live-run.mjs` do the recorded runs on chain |
| `evidence/` | `verify-gate.mjs` and `verify.mjs`, which re-check every on-chain claim in this README; `probe.json`, the last ACL and refusal run; `sidechannels.mjs`, the browser leak check |
| `landing/` | The site served at `/` |
| `scripts/` | `build-site.sh`: the site at `/`, the app at `/app/` |
| `docs/` | Evidence (status, ACL matrix, refusals, side channels, mainnet readiness), architecture, confidentiality, path to production, Slither triage, the checks, video script, X thread |
| `research/` | Notes from before the build |
| `.github/` | CI: tests, build and Slither on both contracts on every push; both on-chain checks on `main` and daily |

## License

MIT, see [LICENSE](LICENSE). Zama's libraries are BSD-3-Clause-Clear.
