# Lattice

[![track](https://img.shields.io/badge/BNB%20Privacy%20Hackathon-Zama%20track-ffd208)](#for-the-judges)
[![CI](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml/badge.svg)](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml)
[![On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml/badge.svg)](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml)
[![Sourcify](https://img.shields.io/badge/Sourcify-exact%20match-1d4f35)](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a)
[![tests](https://img.shields.io/badge/tests-42%20contract%20%C2%B7%20107%20app-1d4f35)](#run-it-yourself)
[![Slither](https://img.shields.io/badge/Slither-0%20high-1d4f35)](docs/SLITHER.md)
[![live](https://img.shields.io/badge/live-BNB%20Smart%20Chain%20testnet-10231a)](https://lattice-vaults.vercel.app/app/)

**[Judges: check it in your browser](https://lattice-vaults.vercel.app/judge/) · [Live demo](https://lattice-vaults.vercel.app/) · [Try it without a wallet](https://lattice-vaults.vercel.app/app/?sample=1) · [Proof on chain](docs/PROOF.md) · [Demo walkthrough](docs/video/lattice-walkthrough.mp4)**

**Yield vaults on BNB Chain where the size of your position is encrypted.** Only you, the vault's named auditor (shown
before anyone deposits) and anyone you share access with can read the number. It uses Zama FHE and the curated vault
model of Zama's confidential vaults on Ethereum. One vault, **Aphrodite, earns real interest from Venus's own testnet
market**: many encrypted deposits go in as one total. The other two run on labelled mock strategies.

Two deposits on BSC testnet, 14 hours apart. Open them on BscScan.

| | Supply to a public market | Deposit into Lattice |
|---|---|---|
| Transaction | Venus vUSDT, [`0xf2e4…2bb4`](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4#eventlog) | Hestia vault, [`0x4b69…ea2e`](https://testnet.bscscan.com/tx/0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e#eventlog) |
| Amount sent | 100 USDT | 500 cUSDC |
| What anyone can read | **100 USDT**, in the token transfer and in Venus's `Mint` event | A vault id, an address and encrypted handles. **No 500 anywhere** |

Lending markets and yield vaults on a public chain work like the left column. Your balance, your entry, your
exit: all public, forever, tied to your address. Lattice is the right column.

> **What it means for your money.** You put 500 cUSDC into a vault. Anyone can see that you deposited, which vault
> and when. The chain never shows how much, and the curator can't read it either. Hestia's named auditor can. If your deposit is under the vault's minimum, the whole
> amount comes straight back and only you can see why. You can share read access with an auditor for a day and take
> it back. You can leave once your lock ends, and nothing can block that exit.

**Proven on chain, end to end.** A fresh wallet ran the vaults on BSC testnet against the real Zama Protocol:
deposits, three refusals, an auditor read and a full exit. **None of the deposit amounts is on chain.**
[What the evidence shows](#what-the-evidence-shows).

**Auditor access you can take back.** A holder granted an auditor read access, the auditor decrypted the position
(500 cUSDC), the holder revoked, and the auditor's next read was refused. Done from a script, and in the app on desktop
and on a phone-sized screen. [Auditor access that expires](#auditor-access-that-expires-and-can-be-revoked-21-dec-2026).

**Honest labels.** Aphrodite's rate is Venus's testnet rate, on test tokens. The other vaults' strategies are mocks:
nothing is invested, and their APY is simulated and paid from reserves the curator funds. The app says so wherever a
rate appears.

**[App](https://lattice-vaults.vercel.app/app/)** · **[Sample account, no wallet](https://lattice-vaults.vercel.app/app/?sample=1)** · [Site](https://lattice-vaults.vercel.app) ·
[How the vaults work](docs/YIELD_GATE.md) · [Strategies and the mainnet route](docs/STRATEGIES.md) · [Check every number](docs/verify.md) · Demo video: to record

<p align="center">
  <img src="docs/img/landing.webp" alt="Lattice home page: Confidential Yield Vaults, beside two real testnet deposits, one with a public amount and one encrypted" width="100%">
  <br><br>
  <img src="docs/img/app.webp" alt="Lattice dashboard: side menu, hidden total, wallets joined, and how to start" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="Lattice dashboard on a phone" width="22%">
</p>

### What only Lattice does

- **Your position is encrypted, and you choose who else reads it.** Each vault names its auditor on chain, before
  you deposit. You can also give an auditor of your choice read access that expires, and revoke it sooner. Neither
  can move funds. The curator can't read your position.
- **Entry checks that can't leak.** A minimum deposit on an encrypted amount can't revert without telling everyone
  the amount was small. So under the minimum, the vault sends the whole amount back and keeps 0. Whether it counted
  is stored for you alone to decrypt.
- **Refusals that are public are the ones that leak nothing.** Not on a vault's allowlist, still in your lock, or
  no position: these revert with a named reason, because none of them reveals an amount.
- **Your own minimum APY.** Set the lowest rate you accept. Vaults below it are marked, and a deposit into one is
  refused in the app before your wallet is asked. It is a check in your browser against the vault's public rate, not
  a contract rule.
- **Exit is never paused.** A curator can pause new deposits. Nothing can stop an exit once the lock ends.
- **The strategy is committed, not shown.** Each vault stores a hash of its strategy. The public sees buckets, the
  curator and auditor hold the detail. In these vaults every strategy is a labelled mock.
- **Every on-chain number below is re-checked** by one script, with no keys and nothing to install.

### Private amounts, still checkable

Lattice hides how much a depositor holds, not who they are, so the usual compliance checks still work.

- **Addresses stay public.** Every deposit shows the wallet, the vault and the time, so KYT, anti-money-laundering and
  sanctions screening of wallets works as on any public market.
- **Approved-wallet vaults.** A curator can limit a vault to wallets it approved, for example after a KYC check.
  Ploutos works this way; a wallet not on the list is refused before any money moves (`NotEligible`).
- **A named auditor per vault.** Set on chain and shown before anyone deposits. It can read positions in that vault and
  can never move funds.
- **Selective disclosure.** A holder can give a compliance team read access through Zama's ACL, with an expiry, and
  revoke it sooner ([finding 7](#what-the-evidence-shows)).

### What the evidence shows

Each finding links to its transaction. `node evidence/verify-gate.mjs` re-reads every one.

1. **The gate is live and is this repository's code.** The vault contract at
   [`0xb6ca…352a`](https://testnet.bscscan.com/address/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a) is an exact
   Sourcify match, creation and runtime ([Sourcify](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a)).
   Its four vaults' terms, read from chain, equal the record. A test checks the app's catalogue equals the record too.
2. **Deposit amounts are not on chain.** The script searches every deposit's and exit's calldata, log topics and log
   data for the plaintext amount. 5, 100, 500 and 1,000 cUSDC and the 997.5 position are not there. As a control,
   the same search finds Ploutos's public 1,000 minimum in its `createVault`.
   One detail, found and stated: Zama's executor logs the vault's public minimum when it compares your deposit
   with it. The Ploutos deposit happened to equal that minimum, so the script skips that one public word and says so.
3. **A stranger is refused before any money moves.** A wallet not on Ploutos's allowlist tried to deposit:
   [reverted `NotEligible`](https://testnet.bscscan.com/tx/0x595b882330a364d2c5764cbc275cdadb1f5974c5ffb253246e553215144dfeb6).
   Replayed today, the same call still fails with `NotEligible`.
4. **Under the minimum, all of it comes back.** 5 cUSDC into Hestia (minimum 10):
   [the deposit](https://testnet.bscscan.com/tx/0x309371d0745b50307a569b67a1b0c753d3e5b157b2abd41b816c3e3173945e33)
   succeeded, refunded in full, and the wallet decrypted "did not count" and a position of 0.
5. **Locks hold, and end.** Exit from Hestia a minute after depositing:
   [reverted `Locked`](https://testnet.bscscan.com/tx/0x0c0bce858d80930f6640cdbcca4b8119bfd75e45a1176dd3197ff0c454d04825).
   Exit from Hermes, a vault since retired, with no position: [reverted `NoPosition`](https://testnet.bscscan.com/tx/0x37e34474dfd25593547749711e25886bfb7135efff96e036f249476ee9217932).
   Exit from Dokime, a proof vault with a 2-minute lock, 126 seconds after depositing:
   [paid out](https://testnet.bscscan.com/tx/0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77),
   and the position decrypted to 0. Two minutes of simulated yield rounds down to 0, which Slither flags and
   [docs/SLITHER.md](docs/SLITHER.md#vault-contract-21-dec-2026-0-high-16-medium-2-low) explains.
6. **Fees and readers work as written.** 500 into Hestia decrypted to a position of 500. 1,000 into Ploutos
   decrypted to 997.5, after its 0.25% entry fee. Hestia's named auditor decrypted that wallet's position, 500, and
   the curator decrypted Hestia's reserve, 500. These decrypted values are recorded, not re-checkable without those
   wallets' keys. The rules behind them are in the contract tests.
7. **Access you share can be taken back.** Through Zama's ACL, a holder gave an auditor read access to their
   positions ([grant](https://testnet.bscscan.com/tx/0x57105b65c5780523b1e3a4ab75888f4a2c32e0376a7b08ffa63eb7e378c79bdf)),
   the auditor decrypted 500, the holder [revoked](https://testnet.bscscan.com/tx/0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04),
   and the auditor's next read was refused. The app then did the same on desktop and phone. The script checks all six
   grant and revoke transactions. The vault contract was not involved.
8. **The app does it with a browser wallet.** On desktop and on a 390 px phone screen, fresh wallets got test USDC,
   shielded it, deposited encrypted (50 and 25 cUSDC), shared read access and revoked it. Refusals showed in plain words.
   The wallet is a test wallet, not MetaMask. [In the app](#in-the-app-with-a-browser-wallet-21-dec-2026).
9. **It works on top of a real market.** Two wallets put 250 and 100 test U into one batch. Only the total, 350, went to
   Venus. Minutes later they withdrew and got 250.000033 and 100.000012 back. Neither 250 nor 100 is in their deposits,
   the settlement or their claims. [The Venus vault](#the-venus-vault-real-interest-21-dec-2026).

### Every Zama feature it uses

| Zama feature | What the vaults do with it | Where |
|---|---|---|
| **Zama Protocol on BSC testnet** (`ZamaBscConfig`) | The gate reads the ACL, executor and KMS verifier for chain 97 from Zama's own config | [`LatticeYieldGate.sol`](contracts/contracts/LatticeYieldGate.sol) |
| **Encrypted inputs** (`externalEuint64`, `FHE.fromExternal`) | Deposits and reserve funding arrive encrypted in the browser for this gate and this wallet | `deposit`, `fundReserve` |
| **Encrypted arithmetic** (`FHE.add`, `sub`, `mul`, `div`) | Positions, entry and exit fees, and simulated yield are all computed on encrypted amounts | `deposit`, `_quote` |
| **Encrypted comparisons and branching** (`FHE.ge`, `le`, `eq`, `select`) | The minimum check, the position cap, and "pay yield only if the reserve covers it". No revert on a secret | `_ticketCheck`, `deposit`, `_quote`, `_settleExit` |
| **Access control** (`FHE.allow`, `allowThis`, `allowTransient`) | A position is readable by its owner and the vault's named auditor. A reserve by its curator. The token gets one-transaction access | `_setPosition`, `_setReserve` |
| **ERC-7984 confidential token** (Zama's official cUSDC wrapper) | Deposits move with `confidentialTransferFrom` under a 10-minute operator. Exits and refunds with `confidentialTransfer` | the gate and [`LiveGate.tsx`](app/src/components/LiveGate.tsx) |
| **Browser encryption** (`useEncrypt`) | The deposit amount is encrypted before the transaction is built | `LiveDepositSheet` |
| **User decryption** (`useGrantPermit`, `useDecryptValues`) | You decrypt your own position with a permit only your wallet can sign. A vault's auditor decrypts positions in that vault | Portfolio, the auditor view |
| **Delegated decryption** (ACL `delegateForUserDecryption`, `useDelegateDecryption`, `useRevokeDelegation`, `useDelegatedDecryptValues`) | You give an auditor you pick read access to your positions, with an expiry, and can revoke it. They can never move funds | Portfolio: Share read access, Read a position shared with you |

### Measured

Gas for each step of the 21 Dec run, read from the receipts by the On-chain proof workflow.

<!-- gate-measured:start (written by evidence/verify-gate.mjs --readme; do not edit by hand) -->
| Action | Result | Gas used | Transaction |
|---|---|---:|---|
| Deploy the gate | succeeded | 4,020,981 | [0x2b75d063…](https://testnet.bscscan.com/tx/0x2b75d0634b9bad89708d64a499563bce2f9ab1eac3d57554020500a3b72c2467) |
| Create a vault (Ploutos) | succeeded | 328,239 | [0xf202c8ef…](https://testnet.bscscan.com/tx/0xf202c8efa52430e639df3f2cfe809cc7ea11894e9787c4b45875a08c2a984f56) |
| Fund a reserve (Ploutos) | succeeded | 668,161 | [0x1863e9f2…](https://testnet.bscscan.com/tx/0x1863e9f2f8faa204270bd46a9589a1a93dfd2c3c14d7c7b4ad6de1bbfc1761f2) |
| Deposit, encrypted (Hestia, 500) | succeeded | 1,400,466 | [0x4b697e1d…](https://testnet.bscscan.com/tx/0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e) |
| Deposit with entry fee (Ploutos, 1,000) | succeeded | 1,465,987 | [0x77e49cb0…](https://testnet.bscscan.com/tx/0x77e49cb0a987da497367c13302ae3a13f91f54f11a569be99d4596d0a5bf11ee) |
| Deposit under the minimum: sent back | succeeded | 1,463,669 | [0x309371d0…](https://testnet.bscscan.com/tx/0x309371d0745b50307a569b67a1b0c753d3e5b157b2abd41b816c3e3173945e33) |
| Refused: not on the approved list | reverted | 35,835 | [0x595b8823…](https://testnet.bscscan.com/tx/0x595b882330a364d2c5764cbc275cdadb1f5974c5ffb253246e553215144dfeb6) |
| Refused: exit before the lock | reverted | 31,349 | [0x0c0bce85…](https://testnet.bscscan.com/tx/0x0c0bce858d80930f6640cdbcca4b8119bfd75e45a1176dd3197ff0c454d04825) |
| Exit after the lock (Dokime) | succeeded | 913,597 | [0x469d37ae…](https://testnet.bscscan.com/tx/0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77) |

On-chain checks by `node evidence/verify-gate.mjs`: **100 passed, 0 failed** (2026-12-21).
<!-- gate-measured:end -->

### Check it yourself in 90 seconds

Fastest: open [/judge](https://lattice-vaults.vercel.app/judge/) and press **Run the checks**. Your browser re-reads eight
findings from BNB Chain testnet, with no wallet. The page also lists what is not proven yet. For more:

1. Start the **[judge loop](https://lattice-vaults.vercel.app/app/?judge=1#/vault/ploutos)**: a refusal receipt, a sealed
   deposit, a reveal that seals itself again, an itemised exit, then what is not tested. No wallet. The sample account
   starts with 4,280 private cUSDC, 1,000 private U and no positions, runs every check and all the maths in your browser,
   and can be reset at any time.
2. Open the two deposits at the top of this page on BscScan and compare them.
3. Run the checks. You need Node 22, no keys and no installs:

   ```bash
   git clone https://github.com/kaizen-builds/lattice && cd lattice
   node evidence/verify-gate.mjs
   ```

   It prints each check and ends with `N passed, 0 failed`, or prints each `FAIL` and exits 1. What every part
   checks: [docs/verify.md](docs/verify.md).

### For the judges

| Judged on | Where to see it |
|---|---|
| **Use case:** what becomes possible when financial data stays confidential | Yield vaults where the size of each position is private, with a named auditor and entry rules that work on encrypted amounts. On a public chain every vault position is a public number. [How it works](#how-it-works) |
| **Confidentiality design:** what stays encrypted and who can decrypt it | [Who can read what](#who-can-read-what), findings 2 to 4 above, and [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md) (key trust, inference risks, the token owner's powers) |
| **Functionality:** the full application on BNB Smart Chain testnet | The gate, its 4 vaults and the 8 run transactions re-checked by `node evidence/verify-gate.mjs`, and daily by the [On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml) workflow. The [app](https://lattice-vaults.vercel.app/app/) deposits and exits on testnet with a browser wallet |
| **User experience:** encrypted state made simple | Four pages: Dashboard, Vaults, Portfolio, Evidence, one main action on each screen. Each vault card shows lock, minimum, risk label and the named auditor, with the APY marked Simulated. Simple and Pro views on each vault. No intro screens: the app opens on the dashboard, with three steps to start. The sample account needs no wallet |
| **Mainnet readiness:** clean, tested, documented code and a path to production | Verified on Sourcify, 42 contract tests and 107 app tests, Slither in CI ([docs/SLITHER.md](docs/SLITHER.md)), [docs/YIELD_GATE.md](docs/YIELD_GATE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRODUCTION.md](docs/PRODUCTION.md) |

### How it runs

Your browser talks to the contract directly, with no Lattice server in between. Amounts are encrypted in the
browser with Zama's SDK. The contract computes on them while encrypted. Zama's coprocessors and threshold KMS run
the FHE work off chain, and Zama's relayer carries decryption requests. No single party can decrypt alone.

```
browser (React + wagmi + @zama-fhe/react-sdk)
  │  amounts leave only as encrypted handles
  ▼
BSC testnet:  USDCMock ──shield──▶ cUSDCMock (ERC-7984, Zama's official wrapper)
                                       ▲
                     Lattice vault contract (vaults · entry checks · simulated yield · exit)
  Zama Protocol: ACL (incl. delegated decryption) · FHEVMExecutor · InputVerifier · KMSVerifier
  off chain: coprocessors + threshold KMS, through relayer.testnet.zama.org
```

## Live on BSC testnet

| Contract | Address | What it is |
|---|---|---|
| USDCMock | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | Public test USDC (Zama's, 6 decimals) |
| cUSDCMock | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama's official ERC-7984 wrapper for it ([Sourcify](https://sourcify.dev/server/v2/contract/97/0xbD875FBC6048461f703691793049Da082CeF9e78)) |
| Lattice vaults | [`0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a`](https://testnet.bscscan.com/address/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a) | The vaults, from this repository ([Sourcify](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a), exact match) |

The vaults on chain. Terms are public; amounts are not.

| Vault | Risk | Lock | Simulated APY | Entry fee / exit fee | Minimum | Entry | Auditor |
|---|---|---|---:|---|---:|---|---|
| Hestia (0) | Low | 1 day | 4.80% | 0% / 0.10% | 10 | Open to all | Demo auditor |
| Ploutos (1) | Medium | 30 days | 9.50% | 0.25% / 0.50% | 1,000 | Approved only | Demo auditor |
| Hermes (2), retired | High | 7 days | 14% | 0.10% / 0.30% | 250 | Approved only | None |
| Dokime (3) | Low | 2 minutes | 14% | 0% / 0.10% | 10 | Open to all | Demo auditor |

Dokime is a proof vault, there so an exit after the lock could be shown in minutes. It is not in the app. Hermes is retired from
the app too: nobody ever deposited in it, and a contract entry can't be deleted. The demo
auditor is a testnet wallet whose key is held outside this repository.

The only source of truth for addresses and hashes is
[`contracts/deployments/yield-gate.json`](contracts/deployments/yield-gate.json). Trust no other Lattice address.

### The vault run, 21 Dec 2026

Run with [`app/scripts/gate-live-run.mjs`](app/scripts/gate-live-run.mjs): Zama's official SDK and the same calls
as the app's buttons, from a fresh wallet
[`0xB654…eE05`](https://testnet.bscscan.com/address/0xB654dE433Cb176293A9c0bFA5D2A7Cb61959eE05) and a stranger
[`0xeCc6…3f2E`](https://testnet.bscscan.com/address/0xeCc6e39f32cbCaAAF5B69fee7087a6fe49063f2E).

| Step | Result | Transaction |
|---|---|---|
| Stranger deposits into gated Ploutos | reverts `NotEligible` | [`0x595b…feb6`](https://testnet.bscscan.com/tx/0x595b882330a364d2c5764cbc275cdadb1f5974c5ffb253246e553215144dfeb6) |
| 5 into Hestia, minimum 10 | refunded in full; wallet decrypted "did not count", position **0** | [`0x3093…5e33`](https://testnet.bscscan.com/tx/0x309371d0745b50307a569b67a1b0c753d3e5b157b2abd41b816c3e3173945e33) |
| 500 into Hestia | position decrypted **500** | [`0x4b69…ea2e`](https://testnet.bscscan.com/tx/0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e) |
| 1,000 into Ploutos | position decrypted **997.5**, after the 0.25% entry fee | [`0x77e4…11ee`](https://testnet.bscscan.com/tx/0x77e49cb0a987da497367c13302ae3a13f91f54f11a569be99d4596d0a5bf11ee) |
| Hestia's auditor reads that position | decrypted **500** | off chain, with the auditor's permit |
| Curator reads Hestia's reserve | decrypted **500** | off chain, with the curator's permit |
| Exit Hestia inside the 1-day lock | reverts `Locked` | [`0x0c0b…4825`](https://testnet.bscscan.com/tx/0x0c0bce858d80930f6640cdbcca4b8119bfd75e45a1176dd3197ff0c454d04825) |
| Exit Hermes with no position | reverts `NoPosition` | [`0x37e3…7932`](https://testnet.bscscan.com/tx/0x37e34474dfd25593547749711e25886bfb7135efff96e036f249476ee9217932) |
| 100 into Dokime, 2-minute lock | deposited | [`0xe56c…60d1`](https://testnet.bscscan.com/tx/0xe56c1cb55762c786dd4d2f40b3959627494bce3021c3de167fab2a5cdde360d1) |
| Exit Dokime after the lock | principal back, minus the 0.10% exit fee. Two minutes of yield rounds to 0. Position decrypted **0** | [`0x469d…3f77`](https://testnet.bscscan.com/tx/0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77) |

### The Venus vault: real interest, 21 Dec 2026

Aphrodite sits on Venus's Core Pool market for U on BSC testnet. Wallets join a batch with encrypted amounts. When the
batch closes, Zama decrypts **only the total**, the contract supplies it to Venus, and each wallet claims an encrypted
share. Leaving works the same way in reverse. No owner, no pause, no upgrade, no Lattice fee.

| Step | Wallet A | Wallet B |
|---|---|---|
| Join with an encrypted amount | 250 U: [`0x5b5d…ca21`](https://testnet.bscscan.com/tx/0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21) | 100 U: [`0xc97b…c6e4`](https://testnet.bscscan.com/tx/0xc97bac914572b4ebaaa94fe9fd81367ba3749a48e9ebc7d258fe2780d2bec6e4) |
| Batch closes, the total goes to Venus | [`0xd00d…d8aa`](https://testnet.bscscan.com/tx/0xd00d38c6bbe4b33d0a5002e90a0732d26e56c4e4ec0fe9ecdc317baaa911d8aa) · [`0xba97…c6de`](https://testnet.bscscan.com/tx/0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de). Public total: **350** | same |
| Claim an encrypted share | [`0xda13…f504`](https://testnet.bscscan.com/tx/0xda133c210fd2f8cc1b5d744faf85f6b1e2b5f8c5b966b3f6f9d778743b06f504) | [`0xd188…9e81`](https://testnet.bscscan.com/tx/0xd188db1dfbdc9202c499297e88e7cd7bb89d158138d99f796be668e1952a9e81) |
| B asks for A's balance | | **refused** by Zama |
| Ask to leave | [`0x7978…3177`](https://testnet.bscscan.com/tx/0x797802530428b3781bd0702cec2c38497339de2cad721bf111303a9d1e2c3177) | [`0xabc1…a6d0`](https://testnet.bscscan.com/tx/0xabc1bb7bf9ee0d468e04b110f4e0265897d94af5db8e12fbca075c092742a6d0) |
| Batch closes, Venus pays out | [`0x6a67…3ef9`](https://testnet.bscscan.com/tx/0x6a6723eb7680a3e94864baf45e15e1a164c4576b106ad5d2ffc0134ac62e3ef9) · [`0x00cc…e2d3`](https://testnet.bscscan.com/tx/0x00ccfcdcaeed9111bee4ab72646120769417551b9a5ee9b67d26c858daafe2d3) | same |
| Claim | **250.000033 U**: [`0xb5cf…f630`](https://testnet.bscscan.com/tx/0xb5cfaafceb2526ede240d18dbe159c19a925b04ae82343a58808e2c9a37ff630) | **100.000012 U**: [`0x299b…0cb2`](https://testnet.bscscan.com/tx/0x299b307b79ed3daf6ae33825c148f81053a9e0a6c28938c01b42edb4a13e0cb2) |

**The same loop in the app**, with two browser wallets, one at desktop size and one at phone size: 120 and 80 in
([`0xd1cf…ed3e`](https://testnet.bscscan.com/tx/0xd1cf7c1507f9c9e7cf0b257f97d89391da7003cce2c1b3e95304d0b0c395ed3e), [`0x93a3…b54f`](https://testnet.bscscan.com/tx/0x93a34fe93d435a7306d3e4130b0eb5a7c2c444396973bc5ef8e5153ee1edb54f)), settled as one public total of 200 ([`0x4a45…c5cd`](https://testnet.bscscan.com/tx/0x4a451e85800ce9ccebc3b0d82db60521a6449c1aca078a02e5492935debfc5cd)), then 50 and 30 out
([`0xb3d8…2f10`](https://testnet.bscscan.com/tx/0xb3d8680dc3cda8b4ae1b5c2fd8163e2f99a7bbe7df44b3fc9bac8a6f4c1c2f10)). The app showed 70 and 50 still in Venus. The wallets are a test harness, not MetaMask. Record:
[venus-app-run.json](contracts/deployments/venus-app-run.json).

**What it does not hide.** The batch total is public. A wallet alone in a batch shows its amount, and in a batch of two
each can subtract their own amount from the total and learn the other's. The joiner count can be padded with empty
wallets. Wrapping U is public too. The contracts are unaudited. Sources:
[VenusBatcher.sol](contracts/contracts/venus/VenusBatcher.sol),
[LatticeWrapper.sol](contracts/contracts/venus/LatticeWrapper.sol), built on OpenZeppelin's `BatcherConfidential`. All four
deployed contracts are exact Sourcify matches. Record: [venus-vault.json](contracts/deployments/venus-vault.json).

**The public comparison.** A test wallet also supplied 100 plain test USDT to Venus's vUSDT market and redeemed it
([supply](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4) ·
[redeem](https://testnet.bscscan.com/tx/0xe90045ebb7f78fca64b2c831d41622541e97a8330e89e33933201135a30abea5)).
The amount is in plain view in both. The other vaults are **not** connected to Venus. Addresses from Venus's own
repository; re-checked by `verify-gate.mjs`. [docs/STRATEGIES.md](docs/STRATEGIES.md)

### In the app, with a browser wallet, 21 Dec 2026

The app itself, in Chromium against BSC testnet, on desktop (1280 px) and on a phone-sized screen (390 px), each with a
fresh wallet. The wallet is a test harness: an injected browser wallet that signs in Node with a key kept outside this
repository. The app sees an ordinary browser wallet. It is not MetaMask, and the WalletConnect QR is not recorded yet.

| Step, in the app | Desktop wallet [`0xF6cF…8B98`](https://testnet.bscscan.com/address/0xF6cF34C03A6897551bCebc2c30aC378E7C8F8B98) | Phone wallet [`0x1977…94eE`](https://testnet.bscscan.com/address/0x1977E469C4486e9674010C7b64De86BA8a8094eE) |
|---|---|---|
| Deposit into gated Ploutos | refused `NotEligible`, no transaction, no gas | refused `NotEligible`, no transaction, no gas |
| Get test USDC | [`0xda5a…3b8f`](https://testnet.bscscan.com/tx/0xda5aec18e2f10e1ba8596a71e6a79b4f809fb55feffb01bbae70be1a802d3b8f) | [`0x79e6…e65e`](https://testnet.bscscan.com/tx/0x79e60f152c20b61e763f0f28d22241f337e8bff1a57b4258715e68a26b97e65e) |
| Shield into private cUSDC (public) | [`0x537d…fd37`](https://testnet.bscscan.com/tx/0x537db6f044307b069e6e6f881ecd858df288d9668c7942b8288cbfc1bdecfd37) approve · [`0x746c…0dab`](https://testnet.bscscan.com/tx/0x746c818ab48291d53fb1a5e68beef664bfd55a49012acbd25e47516e94a70dab) shield | [`0xad13…b438`](https://testnet.bscscan.com/tx/0xad132d603f36c19fe815a709ef8f7d0aa36a260ad9359899d0beb30c0a9bb438) approve · [`0x1b16…c2b5`](https://testnet.bscscan.com/tx/0x1b16694630dac8eec776ba2c6290994baa523fb66b768d26214e1ad721c7c2b5) shield |
| Allow the vault contract for 10 minutes | [`0xfd8b…3131`](https://testnet.bscscan.com/tx/0xfd8b7aed6f859c8d4b8749721e1e09418c892ccd79d596c2182ff63c60bc3131) | [`0xd3be…2664`](https://testnet.bscscan.com/tx/0xd3bed10f0fde7eb0e2824058189b29a971f21e0ea567167eb58c9c1487e82664) |
| Encrypted deposit into Hestia | 50: [`0x2a80…0e8d`](https://testnet.bscscan.com/tx/0x2a803124d1e7403a69a14f08282332642b6e8559b57b9bc1b0ac73c467900e8d). The wallet decrypted "It counted" | 25: [`0x22f8…6ecd`](https://testnet.bscscan.com/tx/0x22f8e170186d2a445686adf181bea1e37d5c3c96872b8197b7921b95a0cc6ecd). Position decrypted **25** |
| The amount in the deposit's calldata and logs | not found | not found |
| Exit inside the lock | stopped by the app with the unlock time, nothing sent | stopped by the app with the unlock time, nothing sent |

Both wallets shielded the exact amount and deposited it within a minute, so someone watching could link the two. That is
the inference risk stated in [Who can read what](#who-can-read-what). Shield a round number, earlier, to avoid it.

Not run in the app yet: the exit after Hestia's 1-day lock (both locks end 22 Dec, about 20:39 UTC) and the demo
auditor's own view. An earlier run on the retired gate is in [docs/EVIDENCE.md](docs/EVIDENCE.md#in-app-run-on-the-earlier-gate-21-dec-2026).

### Auditor access that expires and can be revoked, 21 Dec 2026

A holder shared read access to its Hestia position through Zama's ACL. The vault contract is not involved.

| Step | Script | App, desktop | App, phone-sized |
|---|---|---|---|
| Auditor reads before any grant | refused | refused | refused |
| Holder grants access (2 hours by script, 1 day in the app) | [`0x5710…9bdf`](https://testnet.bscscan.com/tx/0x57105b65c5780523b1e3a4ab75888f4a2c32e0376a7b08ffa63eb7e378c79bdf) | [`0x04a9…5274`](https://testnet.bscscan.com/tx/0x04a97509cd0b8ba6e695e57b3be7b5ec972ea20f619a5efdca61a4d8c2b05274) | [`0x274d…6f6d`](https://testnet.bscscan.com/tx/0x274db3d8982eb60ad566acaa20ad8182f9a857ab61309f8fcb5d76ef60506f6d) |
| Auditor decrypts the holder's Hestia position | **500** | **50** | **25** |
| Holder revokes | [`0xc4d3…3d04`](https://testnet.bscscan.com/tx/0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04) | [`0xbf38…49b8`](https://testnet.bscscan.com/tx/0xbf387f6bf15e5c1eb498e2be305b4e50ceb44963d6c6d1f7ebc2f3d03d0249b8) | [`0xb102…c225`](https://testnet.bscscan.com/tx/0xb1020f9463be05181eb4936e392dd256f0ed7da464a2b76b0d19d13b60c8c225) |
| Auditor reads after the revoke | refused | refused | refused |

The first desktop run found a bug, now fixed: right after a grant, a lagging public node still answered "no access", so
the read and the revoke failed for a few seconds. The app now tries again on that answer.

Not tested: an access that runs out on its own. The shortest expiry Zama allows is one hour, and no run waited for
one to end. Records: [delegation-testnet.json](contracts/deployments/delegation-testnet.json) and [app-run.json](contracts/deployments/app-run.json).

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

**Can't someone work out the amount anyway?** Sometimes, and Lattice says where. If you shield exactly 1,000 and
deposit a minute later, those two public facts tell a story. A depositor count that moves after your deposit says
you are in, not how much. [All the inference risks, stated](docs/CONFIDENTIALITY.md#inference-and-disclosure-risks-stated-not-hidden).

## How it works

**The vault contract** ([source](contracts/contracts/LatticeYieldGate.sol)) holds many vaults. A curator creates each one with public terms and a hash of its strategy, then funds its reserve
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

## Road to mainnet

Lattice is built to sit on top of BNB Chain markets like Venus, Lista DAO and PancakeSwap: the liquidity would stay in
those markets, and only each depositor's position would be encrypted. The Venus vault does this on testnet now. Lista
and PancakeSwap are not wired. What a real strategy would and would not hide is written down in
[docs/STRATEGIES.md](docs/STRATEGIES.md). Zama plans its BNB Chain mainnet for Q1 2027, and Lattice's mainnet waits
on it. Lattice is not a Zama launch partner, and none of these protocols is a Lattice partner. The rest of the
path, and four changes that need an independent review first: [docs/PRODUCTION.md](docs/PRODUCTION.md).

## Run it yourself

Node ≥ 22.23.4, npm ≥ 10.

```bash
node evidence/verify-gate.mjs            # every claim above, re-checked (no keys, no install)
node evidence/verify-gate.mjs --readme   # ...and rewrite the Measured table from the receipts
cd app && npm install && node scripts/probe.mjs   # ACL matrix and 10 refusals, live (no keys, no gas)

cd app && npm install && npm run dev     # the app; Sample mode needs nothing else
cd app && npm test                       # 107 unit tests: vault maths, minimum APY, the sample account, links, terms and strategy hashes against the deployment record, receipts, errors

cd contracts && npm install && npm test  # 42 tests on the cleartext FHEVM: 11 for the gate, 13 for the Venus vault, 18 for the payments contract

bash scripts/build-site.sh               # the whole website as Vercel builds it, into site-dist/
```

Static analysis: [docs/SLITHER.md](docs/SLITHER.md).

### Do the whole run yourself

[`app/scripts/gate-live-run.mjs`](app/scripts/gate-live-run.mjs) deploys a fresh gate, creates the vaults, funds
their reserves and runs every step of the vault run above. It is how the current gate and record were made.

1. `cd app && npm install`.
2. Put a testnet key with some tBNB in a file **outside the repository**. That wallet becomes the curator.
3. Run it. Test wallets for the auditor, the depositor and the stranger are created in `KEYS_FILE` if it is missing.
   Progress is saved after every step, so a rerun resumes instead of paying twice:

   ```bash
   DEPLOYER_KEY_FILE=/path/deployer.key KEYS_FILE=/path/gate-keys.json \
   STATE_FILE=/path/gate-state.json node app/scripts/gate-live-run.mjs
   ```

It writes `contracts/deployments/yield-gate.json`, which `node evidence/verify-gate.mjs` then checks. To repeat the
auditor grant and revoke, run `HOLDER_KEY_FILE=… DELEGATE_KEY_FILE=… node app/scripts/delegate-run.mjs`. Behind an
HTTPS proxy, add `NODE_USE_ENV_PROXY=1`. No key or secret belongs in this repository ([SECURITY.md](SECURITY.md)).

## Limits

Not proven yet, and listed on the [judge page](https://lattice-vaults.vercel.app/judge/) too: real yield outside Aphrodite, an exit from Hestia in the
app after its 1-day lock, a recorded run with MetaMask or WalletConnect, and a Hestia deposit on the redesigned pages (Aphrodite has one).

Testnet only, unaudited, test tokens with no value. Every vault strategy except Aphrodite's is a mock, where nothing is invested: the
APY is simulated and paid from reserves the curator funds. Who deposited, where and when is public; how much is not.
The demo auditor's key is held by the team, so the auditor read could be shown; a real auditor holds their own.
Privacy rests on Zama's threshold KMS and coprocessors, and on the relayer being up. ERC-7984 is a draft standard,
and its operators can move any amount until they expire, so the app asks for 10 minutes and says so.

## Submission

BNB Privacy Hackathon, Zama track. Deadline **15 Jan 2027, 23:59 UTC** on HackQuest.

| Required | Where |
|---|---|
| Codebase | this repository |
| App website | <https://lattice-vaults.vercel.app> |
| Video pitch (3 minutes) | to record; script in [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) |
| X thread or article | to publish; draft in [docs/X_THREAD.md](docs/X_THREAD.md) |
| Submission text | draft in [docs/SUBMISSION.md](docs/SUBMISSION.md) |

## Repository

| Path | What is there |
|---|---|
| `contracts/` | The vault contract, its tests, deploy module and record (`deployments/yield-gate.json`). Also a private payments contract, live and checked on its own ([docs/PAYMENTS.md](docs/PAYMENTS.md)). The source matches the deployed code exactly on Sourcify |
| `app/` | The app: React, Vite, wagmi and Zama's React SDK; Vaults, Portfolio, Evidence; a sample account and testnet. `scripts/gate-live-run.mjs` and `scripts/delegate-run.mjs` do the recorded runs on chain |
| `evidence/` | `verify-gate.mjs`, which re-checks every on-chain claim in this README; `probe.json`, the last ACL and refusal run; `sidechannels.mjs`, the browser leak check |
| `landing/` | The site served at `/` |
| `scripts/` | `build-site.sh`: the site at `/`, the app at `/app/` |
| `docs/` | How the vaults work, strategies, confidentiality, architecture, path to production, Slither triage, the checks, video script, X thread |
| `.github/` | CI: tests, build and Slither on every push; the on-chain checks on `main` and daily |

## License

MIT, see [LICENSE](LICENSE). Zama's libraries are BSD-3-Clause-Clear.
