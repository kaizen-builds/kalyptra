# Lattice

[![track](https://img.shields.io/badge/BNB%20Privacy%20Hackathon-Zama%20track-ffd208)](#for-the-judges)
[![CI](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml/badge.svg)](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml)
[![On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml/badge.svg)](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml)
[![Sourcify](https://img.shields.io/badge/Sourcify-exact%20match-1d4f35)](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a)
[![tests](https://img.shields.io/badge/tests-24%20contract%20%C2%B7%2079%20app-1d4f35)](#run-it-yourself)
[![Slither](https://img.shields.io/badge/Slither-0%20high-1d4f35)](docs/SLITHER.md)
[![live](https://img.shields.io/badge/live-BNB%20Smart%20Chain%20testnet-10231a)](https://lattice-vaults.vercel.app/app/)

**[Try it in 90 seconds, no wallet](https://lattice-vaults.vercel.app/app/?judge=1#/vault/ploutos) · [Watch the demo](https://lattice-vaults.vercel.app/demo/) · [App](https://lattice-vaults.vercel.app/app/) · [For judges](https://lattice-vaults.vercel.app/judge/) · [Proof on chain](docs/PROOF.md)**

**Earn on BNB Chain without showing how much you hold. You choose who can see it.**

Lattice is a set of yield vaults where the size of your position is encrypted with Zama FHE. One vault, **Aphrodite, earns
real interest from Venus's own testnet market**.

Two deposits on BSC testnet. Open both on BscScan and look for the amount.

| | Supply to Venus | Deposit into Lattice |
|---|---|---|
| Transaction | [`0xf2e4…2bb4`](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4) | [`0x4b69…ea2e`](https://testnet.bscscan.com/tx/0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e) |
| Amount sent | 100 USDT | 500 cUSDC |
| What anyone can read | **100 USDT**, in the transfer and in Venus's `Mint` event | A vault id, an address and encrypted handles. **No 500 anywhere** |

<p align="center">
  <img src="docs/img/landing.webp" alt="Lattice home page: Confidential Yield Vaults, beside two real testnet deposits, one with a public amount and one encrypted" width="100%">
  <br><br>
  <img src="docs/img/app.webp" alt="Lattice: choose a vault, with five steps from choosing to exit" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="Lattice on a phone" width="22%">
</p>

## One loop

**Choose a vault → deposit, sealed → earn → choose who sees it → exit.**

| Vault | Earns from | APY | Lock | Entry fee / exit fee | Minimum | Who can join | Auditor |
|---|---|---:|---|---|---:|---|---|
| **Aphrodite** | **Venus's testnet market** | Venus's rate, live | None | None / none | None | Everyone | None |
| Hestia | Demo, nothing invested | 4.80%, simulated | 1 day | None / 0.10% | 10 cUSDC | Everyone | Demo auditor |
| Ploutos | Demo, nothing invested | 9.50%, simulated | 30 days | 0.25% / 0.50% | 1,000 cUSDC | Approved wallets | Demo auditor |

Set a minimum APY and the app refuses any vault below it before your wallet is asked. That is a check in your browser, on
all three vaults, not a contract rule.

## What stays private, and who can open it

| | Who can read it |
|---|---|
| **Your deposit, position, interest and payout** | **Sealed.** You, and only the readers below |
| The vault's named auditor | Hestia and Ploutos have one, shown before you deposit. Permanent, and can never move funds |
| Someone you choose | Hestia and Ploutos. Share for a set time through Zama's ACL, and take it back sooner |
| Whether a deposit met the minimum | Only you |
| Your wallet, the vault and the time | Everyone. Lattice hides how much, not who |
| Aphrodite's batch total | Everyone. Alone in a batch, that total is your amount. With two wallets, each can work out the other's |
| Turning tokens into their private form | Everyone. Do it early, in a round number |

All the inference risks, stated: [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md).

## What the evidence shows

`node evidence/verify-gate.mjs` re-reads these from BSC testnet, with no keys and no installs.

1. **Deposit amounts are not on chain.** The script searches every recorded deposit's calldata and logs for the plaintext
   amount and does not find it. As a control, the same search finds the amounts that are public.
2. **It works on a real market.** Two wallets put 250 and 100 test U into one Aphrodite batch. Venus got
   [one public total, 350](https://testnet.bscscan.com/tx/0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de). They later claimed [250.000033](https://testnet.bscscan.com/tx/0xb5cfaafceb2526ede240d18dbe159c19a925b04ae82343a58808e2c9a37ff630) and [100.000012](https://testnet.bscscan.com/tx/0x299b307b79ed3daf6ae33825c148f81053a9e0a6c28938c01b42edb4a13e0cb2).
3. **A small deposit comes back without telling anyone.** 5 cUSDC into a vault with a minimum of 10 [goes through and is refunded](https://testnet.bscscan.com/tx/0x309371d0745b50307a569b67a1b0c753d3e5b157b2abd41b816c3e3173945e33).
   A revert would have told everyone the amount was small.
4. **Refusals are named when they leak nothing.** A wallet that is not approved: [`NotEligible`](https://testnet.bscscan.com/tx/0x595b882330a364d2c5764cbc275cdadb1f5974c5ffb253246e553215144dfeb6). An exit
   before the lock ends: [`Locked`](https://testnet.bscscan.com/tx/0x0c0bce858d80930f6640cdbcca4b8119bfd75e45a1176dd3197ff0c454d04825).
5. **Access can be taken back.** A holder [shared](https://testnet.bscscan.com/tx/0x57105b65c5780523b1e3a4ab75888f4a2c32e0376a7b08ffa63eb7e378c79bdf) their position, the auditor read 500, the holder
   [revoked](https://testnet.bscscan.com/tx/0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04), and the next read was refused.
6. **Exits pay out.** [Principal back](https://testnet.bscscan.com/tx/0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77), minus the 0.10% fee, 126 seconds after a deposit into a proof vault with a
   2-minute lock. Interest over two minutes rounds to 0.

Decrypted values (500, 250.000033 and so on) are recorded from the run. Only those wallets can read them again.
Every transaction, step by step: [docs/PROOF.md](docs/PROOF.md).

## Check it in 90 seconds

1. Start the **[judge loop](https://lattice-vaults.vercel.app/app/?judge=1#/vault/ploutos)**: a refusal receipt, a sealed deposit,
   a reveal that seals itself again, an itemised exit, then what is not tested. The sample account starts with 4,280 private
   cUSDC, 1,000 private U and no positions. It runs in your browser and you can reset it.
2. On the [judge page](https://lattice-vaults.vercel.app/judge/), press **Run the checks**. Your browser reads eight findings from the chain.
3. Or run every check yourself, with Node 22:

   ```bash
   git clone https://github.com/kaizen-builds/lattice && cd lattice
   node evidence/verify-gate.mjs
   ```

## For the judges

| Judged on | Where to see it |
|---|---|
| **Use case** | On a public chain, a vault position is a public number tied to your address. Here it is not, and the market underneath stays the same |
| **Confidentiality design** | [What stays private](#what-stays-private-and-who-can-open-it), findings 1, 3 and 5, and [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md) |
| **Functionality on BSC testnet** | Three vaults, [all contracts below](#contracts), re-checked daily by the [On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml) workflow |
| **User experience** | Three pages: Vaults, Portfolio, Evidence. One loop. A sample account that needs no wallet |
| **Mainnet readiness** | 24 contract tests, 79 app tests, Slither in CI with 0 high, exact Sourcify matches, and [docs/PRODUCTION.md](docs/PRODUCTION.md) |

## Contracts

BNB Smart Chain testnet, chain 97. Trust no other Lattice address. Records with every transaction are in
[`contracts/deployments/`](contracts/deployments).

| Lattice contract | Address | Source |
|---|---|---|
| Vault contract: Hestia and Ploutos | [`0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a`](https://testnet.bscscan.com/address/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a) | [`LatticeYieldGate.sol`](contracts/contracts/LatticeYieldGate.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a) |
| Aphrodite deposits | [`0x3894136fe93c2a236a49efce66889c143b70b30c`](https://testnet.bscscan.com/address/0x3894136fe93c2a236a49efce66889c143b70b30c) | [`VenusBatcher.sol`](contracts/contracts/venus/VenusBatcher.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x3894136fe93c2a236a49efce66889c143b70b30c) |
| Aphrodite withdrawals | [`0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec`](https://testnet.bscscan.com/address/0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec) | [`VenusBatcher.sol`](contracts/contracts/venus/VenusBatcher.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec) |
| cU, private U | [`0x898da3ff667e6916ef181e5e670b47965ad01044`](https://testnet.bscscan.com/address/0x898da3ff667e6916ef181e5e670b47965ad01044) | [`LatticeWrapper.sol`](contracts/contracts/venus/LatticeWrapper.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x898da3ff667e6916ef181e5e670b47965ad01044) |
| cvU, private Venus shares | [`0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93`](https://testnet.bscscan.com/address/0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93) | [`LatticeWrapper.sol`](contracts/contracts/venus/LatticeWrapper.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93) |

| Used by Lattice | Address | Whose |
|---|---|---|
| USDCMock, test USDC | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | Zama |
| cUSDCMock, private test USDC | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama |
| ACL, who may decrypt what | [`0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`](https://testnet.bscscan.com/address/0x9Adac873Ae2f737AF011f0778305Cff0B220ac36) | Zama |
| U, test stablecoin | [`0x180Bc1a9843A65D4116e44886FD3558515a56A49`](https://testnet.bscscan.com/address/0x180Bc1a9843A65D4116e44886FD3558515a56A49) | Venus testnet |
| vU, Venus's U market | [`0x93969F17d4c1C7B22000eA26D5C2766E0f616D90`](https://testnet.bscscan.com/address/0x93969F17d4c1C7B22000eA26D5C2766E0f616D90) | Venus |
| Demo auditor | [`0x9558A770BE5013A702B4086112d7Cf8776655501`](https://testnet.bscscan.com/address/0x9558A770BE5013A702B4086112d7Cf8776655501) | A test wallet the team holds |

The vault contract also holds two entries that are not in the app and can't be deleted: Dokime, the proof vault with the
2-minute lock, and Hermes, retired with no deposits ever.

## How it works

```
browser        encrypts the amount with Zama's SDK. There is no Lattice server
   │
   ▼
BSC testnet    Hestia, Ploutos    cUSDC → vault contract: encrypted checks, fees, position, exit
               Aphrodite          cU → batch → one public total → Venus → encrypted shares
   │
   ▼
Zama           coprocessors compute on ciphertext. A threshold KMS decrypts, only for allowed readers
```

| Zama feature | What Lattice does with it |
|---|---|
| Encrypted inputs, `FHE.fromExternal` | The deposit amount leaves the browser already encrypted |
| Encrypted maths and `FHE.select` | Minimum, cap, fees and interest are computed without a revert that would leak the amount |
| ACL: `allow`, delegated decryption | You, a named auditor, and readers you add and remove |
| Public decryption with a KMS proof | Only an Aphrodite batch's total, so Venus can receive it |
| ERC-7984 | Private tokens, with Zama's wrapper for cUSDC and OpenZeppelin's `BatcherConfidential` under Aphrodite |

The rules in full: [docs/YIELD_GATE.md](docs/YIELD_GATE.md). Venus, and the markets that are planned:
[docs/STRATEGIES.md](docs/STRATEGIES.md).

### Measured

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

On-chain checks by `node evidence/verify-gate.mjs`: **100 passed, 0 failed** (2026-12-22).
<!-- gate-measured:end -->

## Limits

**Not tested yet:** a run with MetaMask or a phone wallet (the app runs used a test wallet in a real browser), an exit from
Hestia in the app after its 1-day lock, and shared access running out by itself.

**Not claimed:** Lattice is testnet only and unaudited, with test tokens. Hestia and Ploutos invest nothing. Lista and
PancakeSwap are not connected. Neither Zama nor Venus is a partner. Privacy rests on Zama's threshold KMS and coprocessors.

## Run it yourself

```bash
cd app && npm install && npm run dev      # the app
cd app && npm test                        # 79 tests
cd contracts && npm install && npm test   # 24 tests: 11 for the vault contract, 13 for the Venus vault
bash scripts/build-site.sh && node scripts/serve-site.mjs   # the whole site, with its real links, on :4180
```

Node 22.23.4 or newer. No key or secret belongs in this repository ([SECURITY.md](SECURITY.md)). How the recorded runs were made:
[`app/scripts/`](app/scripts).

| Folder | What is in it |
|---|---|
| [`contracts/`](contracts) | The contracts, their tests and the deployment records |
| [`app/`](app) | The app: React, wagmi and Zama's React SDK |
| [`evidence/`](evidence) | The on-chain checker, and the script that writes PROOF.md |
| [`landing/`](landing) | The home page, the judge page and the demo |
| [`docs/`](docs) | [Proof](docs/PROOF.md), [confidentiality](docs/CONFIDENTIALITY.md), [vault rules](docs/YIELD_GATE.md), [strategies](docs/STRATEGIES.md), [path to production](docs/PRODUCTION.md), [Slither](docs/SLITHER.md), [the checks](docs/verify.md) |

Built for the BNB Privacy Hackathon, Zama track. [MIT](LICENSE).
