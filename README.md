# Lattice

[![track](https://img.shields.io/badge/BNB%20Privacy%20Hackathon-Zama%20track-ffd208)](#for-the-judges)
[![CI](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml/badge.svg?branch=lattice-fix)](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml)
[![On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml/badge.svg?branch=lattice-fix)](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml)
[![Sourcify](https://img.shields.io/badge/Sourcify-exact%20match-1d4f35)](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a)
[![tests](https://img.shields.io/badge/tests-29%20contract%20%C2%B7%2087%20app-1d4f35)](#run-it-yourself)
[![Slither](https://img.shields.io/badge/Slither-0%20high-1d4f35)](docs/SLITHER.md)
[![live](https://img.shields.io/badge/live-BNB%20Smart%20Chain%20testnet-10231a)](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/)

**[Live demo](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/) · [Try it without a wallet](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/?sample=1) · [Proof on chain](docs/PROOF.md) · [Demo walkthrough](docs/video/lattice-walkthrough.mp4)**

**Lending and yield protocols: let depositors earn through confidential vaults on top of your existing markets.**
Your liquidity stays where it is, and users' positions stay confidential. Each depositor's position is encrypted with
Zama FHE: only the depositor, the vault's named auditor (shown before anyone deposits) and anyone the depositor shares
access with can read the number. Lattice is not a new lending market and not a credit product. It uses the curated
vault model of Zama's confidential vaults on Ethereum, on BNB Chain.

Two deposits on BSC testnet, a day apart. Open them on BscScan.

| | Supply to a public market | Deposit into Lattice |
|---|---|---|
| Transaction | Venus vUSDT, [`0xf2e4…2bb4`](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4#eventlog) | Hestia vault, [`0x4b69…ea2e`](https://testnet.bscscan.com/tx/0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e#eventlog) |
| Amount sent | 100 USDT | 500 cUSDC |
| What anyone can read | **100 USDT**, in the token transfer and in Venus's `Mint` event | A vault id, an address and encrypted handles. **No 500 anywhere** |

Lending markets and yield vaults on a public chain work like the left column. Your balance, your entry, your
exit: all public, forever, tied to your address. Lattice is the right column.

> **What it means for your money.** You put 500 cUSDC into a vault. Anyone can see that you deposited, which vault
> and when. Nobody can see how much, not even the curator. If your deposit is under the vault's minimum, the whole
> amount comes straight back and only you can see why. You can share read access with an auditor for a day and take
> it back. You can leave once your lock ends, and nothing can block that exit.

**Proven on chain, end to end.** A fresh wallet ran the vaults on BSC testnet against the real Zama Protocol:
deposits, three refusals, an auditor read and a full exit. **None of the deposit amounts is on chain.**
[What the evidence shows](#what-the-evidence-shows).

**Auditor access you can take back.** A holder granted an auditor read access, the auditor decrypted the position
(500 cUSDC), the holder revoked, and the auditor's next read was refused. Done from a script on the current gate, and
in the app on desktop and on a phone on the earlier gate. [Auditor access that expires](#auditor-access-that-expires-and-can-be-revoked-21-dec-2026).

**Honest labels.** The strategies are mocks: nothing is invested. The APY is simulated and paid from reserves the
curator funds. The app says so wherever a rate appears.

**[App](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/)** · **[Sample account, no wallet](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/?sample=1)** · [Site](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app) ·
[How the vaults work](docs/YIELD_GATE.md) · [Strategies and the mainnet route](docs/STRATEGIES.md) · [Check every number](docs/verify.md) · Demo video: to record

<p align="center">
  <img src="docs/img/landing.webp" alt="Lattice landing page: Confidential Yield Vaults, with the three testnet vaults" width="100%">
  <br><br>
  <img src="docs/img/app.webp" alt="Lattice app: three vaults, each with a simulated APY, lock, minimum, risk label and named auditor" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="Lattice vaults on a phone" width="22%">
</p>

### What only Lattice does

- **Your position is encrypted, and you choose who else reads it.** Each vault names its auditor on chain, before
  you deposit. You can also give an auditor of your choice read access that expires, and revoke it sooner. Neither
  can move funds. Nobody else reads your position, the curator included.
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
  curator and auditor hold the detail. Here every strategy is a labelled mock.
- **Every on-chain number below is re-checked** by one script, with no keys and nothing to install.

### Private amounts, still checkable

Lattice hides how much a depositor holds, not who they are, so the usual compliance checks still work.

- **Addresses stay public.** Every deposit shows the wallet, the vault and the time, so KYT, anti-money-laundering and
  sanctions screening of wallets works as on any public market.
- **Approved-wallet vaults.** A curator can limit a vault to wallets it approved, for example after a KYC check.
  Ploutos and Hermes work this way; a wallet not on the list is refused before any money moves (`NotEligible`).
- **A named auditor per vault.** Set on chain and shown before anyone deposits. It can read positions in that vault and
  can never move funds.
- **Selective disclosure.** A holder can give a compliance team read access through Zama's ACL, with an expiry, and
  revoke it sooner ([finding 7](#what-the-evidence-shows)).

### What the evidence shows

Each finding links to its transaction. `node evidence/verify-gate.mjs` re-reads every one except finding 8, which is
a recorded browser run.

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
   Exit from Hermes with no position: [reverted `NoPosition`](https://testnet.bscscan.com/tx/0x37e34474dfd25593547749711e25886bfb7135efff96e036f249476ee9217932).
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
   the auditor decrypted 170, the holder [revoked](https://testnet.bscscan.com/tx/0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04),
   and the auditor's next read was refused. The script checks all six grant and revoke transactions, from the app and
   from the script. The gate contract did not change.
8. **The app does it with a browser wallet.** On desktop and on a 390 px phone screen, fresh wallets got test USDC,
   shielded it, deposited encrypted and decrypted their own positions in the app. Refusals showed in plain words. Each transaction is linked in
   [In the app](#in-the-app-with-a-browser-wallet-21-dec-2026).
9. **The public market it is built to sit on is live, and public.** A test wallet supplied 100 USDT to Venus on BSC
   testnet and redeemed it. The amount is in plain view in both. Lattice is not connected to Venus yet.
   [The planned route](#the-planned-route-checked-venus-on-testnet-21-dec-2026).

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

On-chain checks by `node evidence/verify-gate.mjs`: **56 passed, 0 failed** (2026-12-21).
<!-- gate-measured:end -->

### Check it yourself in 90 seconds

1. Open the app with the **[sample account](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/?sample=1)**. It runs every check
   and all the maths of the gate in your browser, with no wallet, and is labelled "Sample · nothing on-chain".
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
| **Functionality:** the full application on BNB Smart Chain testnet | The gate, its 4 vaults and the 8 run transactions re-checked by `node evidence/verify-gate.mjs`, and daily by the [On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml) workflow. The [app](https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app/app/) deposits and exits on testnet with a browser wallet |
| **User experience:** encrypted state made simple | Three pages: Vaults, Portfolio, Evidence, one main action on each screen. Each vault card shows lock, minimum, risk label and the named auditor, with the APY marked Simulated. Simple and Pro views on each vault. A three-screen intro, with Skip. The sample account needs no wallet |
| **Mainnet readiness:** clean, tested, documented code and a path to production | Verified on Sourcify, 29 contract tests and 87 app tests, Slither in CI ([docs/SLITHER.md](docs/SLITHER.md)), [docs/YIELD_GATE.md](docs/YIELD_GATE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRODUCTION.md](docs/PRODUCTION.md) |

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

| Vault | Risk | Lock | Simulated APY | Fees in / out | Minimum | Entry | Auditor |
|---|---|---|---:|---|---:|---|---|
| Hestia (0) | Low | 1 day | 4.80% | 0% / 0.10% | 10 | Open to all | Demo auditor |
| Ploutos (1) | Medium | 30 days | 9.50% | 0.25% / 0.50% | 1,000 | Approved only | Demo auditor |
| Hermes (2) | High | 7 days | 14% | 0.10% / 0.30% | 250 | Approved only | None |
| Dokime (3) | Low | 2 minutes | 14% | 0% / 0.10% | 10 | Open to all | Demo auditor |

Dokime is a proof vault, there so an exit after the lock could be shown in minutes. It is not in the app. The demo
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
| Exit Dokime after the lock | principal back with its simulated yield, minus the 0.10% exit fee. Position decrypted **0** | [`0x469d…3f77`](https://testnet.bscscan.com/tx/0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77) |

### The planned route, checked: Venus on testnet, 21 Dec 2026

A test wallet supplied 100 plain test USDT to Venus's vUSDT market on BSC testnet and redeemed it in full
([supply](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4) ·
[redeem](https://testnet.bscscan.com/tx/0xe90045ebb7f78fca64b2c831d41622541e97a8330e89e33933201135a30abea5)).
The testnet supply rate was 0%, and the gate is **not** connected to Venus: it cannot send encrypted cUSDC to a public
market. Addresses from Venus's own repository; re-checked by `verify-gate.mjs`. [docs/STRATEGIES.md](docs/STRATEGIES.md)

### In the app, with a browser wallet, 21 Dec 2026 (earlier gate)

This run used the earlier gate, [`0x4da3…1b7e`](https://testnet.bscscan.com/address/0x4da3608311408e4662ad9843364a87bca9411b7e),
before the contracts were renamed and redeployed later the same day. The app now points at the gate above; the
hashes below stay on BscScan as they were. The app itself, run in Chromium against BSC testnet, on desktop (1280 px) and on a phone-sized screen (390 px), each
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

A holder shared read access to its Hestia position with the demo auditor through Zama's ACL. The gate contract is
unchanged. The script ran against the current gate, from the fresh wallet above. The app runs used the earlier gate,
with the desktop wallet as holder and the phone wallet as auditor.

| Step | Script, current gate | App, desktop, earlier gate | App, phone, earlier gate |
|---|---|---|---|
| Auditor reads before any grant | refused | refused | refused |
| Holder grants access (2 hours by script, 1 day in the app) | [`0x5710…9bdf`](https://testnet.bscscan.com/tx/0x57105b65c5780523b1e3a4ab75888f4a2c32e0376a7b08ffa63eb7e378c79bdf) | [`0x41e0…a217`](https://testnet.bscscan.com/tx/0x41e02d81fc6ae4ee680757cd3e85c3960a5b2cd9f7b75dda88d26b256a92a217) | [`0x4f99…098e`](https://testnet.bscscan.com/tx/0x4f9917a670277ec3584fc8dc3f3d537566f7f9c6468282d982b54c7cd2c4098e) |
| Auditor decrypts the holder's Hestia position | **500** | **170** | **170** |
| Holder revokes | [`0xc4d3…3d04`](https://testnet.bscscan.com/tx/0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04) | [`0xec9c…ad6c`](https://testnet.bscscan.com/tx/0xec9cfaa9cb80059fcf888e4caad67b7ddb58a2aecfaa528574540298698dad6c) | [`0xc82a…b1d1`](https://testnet.bscscan.com/tx/0xc82acb64c8c006de2d600cbc71026f1436d3c7252965d16cd6303233c945b1d1) |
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

Lattice is built to sit on top of BNB Chain markets like Venus, Lista DAO and PancakeSwap: the liquidity stays in
those markets, and only each depositor's position is encrypted. Today none of that is wired. The gate cannot send
encrypted cUSDC into a public market, and what a real strategy would and would not hide is written down in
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
cd app && npm test                       # 87 unit tests: vault maths, minimum APY, terms and strategy hashes against the deployment record, receipts, errors

cd contracts && npm install && npm test  # 29 tests on the cleartext FHEVM: 11 for the gate, 18 for the payments contract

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

Testnet only, unaudited, test tokens with no value. Every vault strategy is a mock and nothing is invested: the
APY is simulated and paid from reserves the curator funds. Who deposited, where and when is public; how much is not.
The demo auditor's key is held by the team, so the auditor read could be shown; a real auditor holds their own.
Privacy rests on Zama's threshold KMS and coprocessors, and on the relayer being up. ERC-7984 is a draft standard,
and its operators can move any amount until they expire, so the app asks for 10 minutes and says so.

## Submission

BNB Privacy Hackathon, Zama track. Deadline **15 Jan 2027, 23:59 UTC** on HackQuest.

| Required | Where |
|---|---|
| Codebase | this repository |
| App website | <https://kalyptra-git-lattice-fix-defiemmy6-9900.vercel.app> |
| Video pitch (3 minutes) | to record; script in [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) |
| X thread or article | to publish; draft in [docs/X_THREAD.md](docs/X_THREAD.md) |
| Submission text | draft in [docs/SUBMISSION.md](docs/SUBMISSION.md) |

## Repository

| Path | What is there |
|---|---|
| `contracts/` | The vault contract, its tests, deploy module and record (`deployments/yield-gate.json`). Also a private payments contract, live and checked on its own ([docs/PAYMENTS.md](docs/PAYMENTS.md)). The Solidity files keep the names they were verified under, so the source still matches the deployed code byte for byte |
| `app/` | The app: React, Vite, wagmi and Zama's React SDK; Vaults, Portfolio, Evidence; a sample account and testnet. `scripts/gate-live-run.mjs` and `scripts/delegate-run.mjs` do the recorded runs on chain |
| `evidence/` | `verify-gate.mjs`, which re-checks every on-chain claim in this README; `probe.json`, the last ACL and refusal run; `sidechannels.mjs`, the browser leak check |
| `landing/` | The site served at `/` |
| `scripts/` | `build-site.sh`: the site at `/`, the app at `/app/` |
| `docs/` | How the vaults work, strategies, confidentiality, architecture, path to production, Slither triage, the checks, video script, X thread |
| `.github/` | CI: tests, build and Slither on every push; the on-chain checks on `main` and daily |

## License

MIT, see [LICENSE](LICENSE). Zama's libraries are BSD-3-Clause-Clear.
