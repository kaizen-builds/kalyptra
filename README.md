# Lattice

[![track](https://img.shields.io/badge/BNB%20Privacy%20Hackathon-Zama%20track-ffd208)](#for-the-judges)
[![CI](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml/badge.svg)](https://github.com/kaizen-builds/lattice/actions/workflows/ci.yml)
[![On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml/badge.svg)](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml)
[![Sourcify](https://img.shields.io/badge/Sourcify-exact%20match-1d4f35)](#contracts)
[![tests](https://img.shields.io/badge/tests-13%20contract%20%C2%B7%2045%20app-1d4f35)](#run-it-yourself)
[![Slither](https://img.shields.io/badge/Slither-0%20high-1d4f35)](docs/SLITHER.md)

**Earn on Venus without showing how much you hold.**

Lattice is one private vault on top of Venus's own market on BNB Chain testnet. The money goes to Venus and earns Venus's
rate. How much of it is yours stays encrypted with Zama FHE. You choose who else can see it, and you can take that back.

**[Try it in 90 seconds, no wallet](https://lattice-vaults.vercel.app/app/?judge=1#/vault) · [Watch the demo](https://lattice-vaults.vercel.app/demo/) · [Open the app](https://lattice-vaults.vercel.app/app/) · [For judges](https://lattice-vaults.vercel.app/judge/) · [Every transaction](docs/PROOF.md)**

## The difference, on chain

Two real deposits on BSC testnet. Open both and look for the amount.

| | Straight into Venus | Into Venus, through Lattice |
|---|---|---|
| Transaction | [`0xf2e4…2bb4`](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4) | [`0x5b5d…ca21`](https://testnet.bscscan.com/tx/0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21) |
| We sent | 100 USDT | 250 U |
| Anyone can read | **100 USDT** | A wallet, a vault and a time. **No 250 anywhere** |

<p align="center">
  <img src="docs/img/landing.webp" alt="Lattice home page: Private yield on Venus, beside two real testnet deposits, one with a public amount and one encrypted" width="100%">
  <br><br>
  <img src="docs/img/app.webp" alt="My position in Lattice: the owner shares it, and the accountant's screen shows the amount" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="The vault on a phone" width="22%">
</p>

## How it works

```
 you          deposit 250          encrypted in your browser
 someone      deposit 100          encrypted in their browser
                  │
                  ▼
 Lattice      adds them up while encrypted. Zama decrypts only the total
                  │
                  ▼
 Venus        receives 350, pays interest
                  │
                  ▼
 Lattice      gives each of you an encrypted share of it
```

1. **Get private test money.** Free, one step in the app.
2. **Deposit.** It waits 2 to 10 minutes for others, so amounts mix. Then only the total goes to Venus.
3. **Earn.** You hold a private share that grows at Venus's rate.
4. **Share it, if you want.** With one address, for a set time. Take it back whenever you like.
5. **Withdraw.** No lock. It leaves the same way, as part of a total.

There is no Lattice server, owner, pause, upgrade or fee.

## What is hidden, and what is not

| | Who can read it |
|---|---|
| **How much you deposit, hold and withdraw** | **Only you, and anyone you share your position with** |
| Your wallet, the vault and the time | Everyone. Lattice hides how much, not who |
| The total of each group of deposits | Everyone. Venus has to receive a real number |
| Making money private in the first place | Everyone. Do it early, in a round number |

**The honest limit:** deposit alone, and the total is your amount. With two people, each can work out the other's. More
people, more privacy. All of it is in [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md).

## What we proved

1. **Two hidden deposits, one public number.** Two wallets put in 250 and 100. Venus received
   [350](https://testnet.bscscan.com/tx/0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de), and neither part is on chain.
2. **Real interest.** They got back [250.000033](https://testnet.bscscan.com/tx/0xb5cfaafceb2526ede240d18dbe159c19a925b04ae82343a58808e2c9a37ff630) and [100.000012](https://testnet.bscscan.com/tx/0x299b307b79ed3daf6ae33825c148f81053a9e0a6c28938c01b42edb4a13e0cb2). Venus paid the difference.
3. **Nobody else can look.** One depositor asked for the other's balance, and Zama refused.
4. **Sharing works, and so does taking it back.** A reader was refused, then [given access](https://testnet.bscscan.com/tx/0x30a79dbbd33942b357e4e3e2b5f705128daa9fda9415f7691dcf63b62b2dec20) and read the
   owner's exact number, then [lost it](https://testnet.bscscan.com/tx/0x9cb9968849ed5c54cffd7bbae63d8a9a87530494f86b31ed9f4c27e57232ea5d) and was refused again.
5. **It works in the app.** Two browser wallets, one at laptop size and one at phone size, shared, were refused, deposited together and withdrew.

Every transaction, step by step: [docs/PROOF.md](docs/PROOF.md).

## Check it in 90 seconds

1. Take the **[guided tour](https://lattice-vaults.vercel.app/app/?judge=1#/vault)**. The sample account starts with 1,000 private U and nothing in the vault.
   It runs in your browser and needs no wallet.
2. On the [judge page](https://lattice-vaults.vercel.app/judge/), press **Run the checks**. Your browser reads eight findings from the chain.
3. Or run every check yourself with Node 22. No keys, no installs:

   ```bash
   git clone https://github.com/kaizen-builds/lattice && cd lattice
   node evidence/verify.mjs
   ```

## For the judges

| Judged on | Where to see it |
|---|---|
| **Use case** | Today a deposit is a public number tied to your address. Lattice hides it without moving anyone's liquidity: the market underneath is still Venus |
| **Confidentiality design** | [What is hidden](#what-is-hidden-and-what-is-not), and [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md) for every way an amount can still leak |
| **Functionality on BSC testnet** | [Four contracts](#contracts) on Venus's real testnet market, re-checked daily by the [On-chain proof](https://github.com/kaizen-builds/lattice/actions/workflows/onchain.yml) workflow |
| **User experience** | Three pages: Vault, My position, Proof. A sample account that needs no wallet |
| **Mainnet readiness** | 13 contract tests, 45 app tests, Slither with 0 high, exact Sourcify matches, and [docs/PRODUCTION.md](docs/PRODUCTION.md) |

## Contracts

BNB Smart Chain testnet, chain 97. Trust no other Lattice address.

| Contract | Address | Source |
|---|---|---|
| Deposits | [`0x3894136fe93c2a236a49efce66889c143b70b30c`](https://testnet.bscscan.com/address/0x3894136fe93c2a236a49efce66889c143b70b30c) | [`VenusBatcher.sol`](contracts/contracts/venus/VenusBatcher.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x3894136fe93c2a236a49efce66889c143b70b30c) |
| Withdrawals | [`0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec`](https://testnet.bscscan.com/address/0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec) | [`VenusBatcher.sol`](contracts/contracts/venus/VenusBatcher.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec) |
| cU, private U | [`0x898da3ff667e6916ef181e5e670b47965ad01044`](https://testnet.bscscan.com/address/0x898da3ff667e6916ef181e5e670b47965ad01044) | [`LatticeWrapper.sol`](contracts/contracts/venus/LatticeWrapper.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x898da3ff667e6916ef181e5e670b47965ad01044) |
| cvU, private vault share | [`0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93`](https://testnet.bscscan.com/address/0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93) | [`LatticeWrapper.sol`](contracts/contracts/venus/LatticeWrapper.sol) · [Sourcify](https://sourcify.dev/server/v2/contract/97/0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93) |

Not ours, but used: Venus's U market [`0x93969F17d4c1C7B22000eA26D5C2766E0f616D90`](https://testnet.bscscan.com/address/0x93969F17d4c1C7B22000eA26D5C2766E0f616D90),
the test stablecoin U [`0x180Bc1a9843A65D4116e44886FD3558515a56A49`](https://testnet.bscscan.com/address/0x180Bc1a9843A65D4116e44886FD3558515a56A49),
and Zama's access contract [`0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`](https://testnet.bscscan.com/address/0x9Adac873Ae2f737AF011f0778305Cff0B220ac36).

## Under the hood

| Zama feature | What Lattice does with it |
|---|---|
| Encrypted inputs | Your amount leaves the browser already encrypted |
| Encrypted addition | Deposits are added up without opening any of them |
| Public decryption with a proof | Opens the total, and nothing else, so Venus can receive it. The contract checks the proof |
| Access control and delegated decryption | You read your own position, and share or take back access. No Lattice contract is involved |
| ERC-7984 private tokens | Your money and your vault share are both private tokens |

The two batch contracts build on OpenZeppelin's `BatcherConfidential`. What Lattice adds: a clock that makes a lone deposit
wait longer, the Venus calls, and a refund for everyone if Venus refuses for a day.

### Measured

<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->
| Action | Gas used | Transaction |
|---|---:|---|
| Make 300 U private | 360,229 | [0x125b9dc2…](https://testnet.bscscan.com/tx/0x125b9dc2622aa6519c3a1a5bec4c3a741c57eb3e00ed3b181b02e01e16e9e914) |
| Deposit, encrypted | 1,284,479 | [0x5b5d3b76…](https://testnet.bscscan.com/tx/0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21) |
| Send the group on | 450,048 | [0xd00d38c6…](https://testnet.bscscan.com/tx/0xd00d38c6bbe4b33d0a5002e90a0732d26e56c4e4ec0fe9ecdc317baaa911d8aa) |
| Supply the total to Venus | 1,116,888 | [0xba970600…](https://testnet.bscscan.com/tx/0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de) |
| Get your private share | 607,996 | [0xda133c21…](https://testnet.bscscan.com/tx/0xda133c210fd2f8cc1b5d744faf85f6b1e2b5f8c5b966b3f6f9d778743b06f504) |
| Ask to withdraw, encrypted | 1,284,455 | [0x79780253…](https://testnet.bscscan.com/tx/0x797802530428b3781bd0702cec2c38497339de2cad721bf111303a9d1e2c3177) |
| Get your money | 584,139 | [0xb5cfaafc…](https://testnet.bscscan.com/tx/0xb5cfaafceb2526ede240d18dbe159c19a925b04ae82343a58808e2c9a37ff630) |
| Share your position | 55,667 | [0x30a79dbb…](https://testnet.bscscan.com/tx/0x30a79dbbd33942b357e4e3e2b5f705128daa9fda9415f7691dcf63b62b2dec20) |
| Take it back | 37,923 | [0x9cb99688…](https://testnet.bscscan.com/tx/0x9cb9968849ed5c54cffd7bbae63d8a9a87530494f86b31ed9f4c27e57232ea5d) |

On-chain checks by `node evidence/verify.mjs`: **46 passed, 0 failed** (2026-12-22).
<!-- measured:end -->

## Limits

**Not tested yet:** MetaMask or a phone wallet (the app runs used a test wallet in a real browser), more than two wallets in
one group on the real chain, and Venus refusing a deposit on the real chain (contract tests cover that one).

**Not claimed:** Lattice is unaudited and runs on testnet with test money. Neither Zama nor Venus is a partner. Privacy
rests on Zama's network, and on enough people using the vault at the same time.

**Next:** more markets under the same design, a real wallet recorded end to end, and an audit before any real money. The
whole list is in [docs/PRODUCTION.md](docs/PRODUCTION.md).

## Run it yourself

```bash
cd app && npm install && npm run dev      # the app
cd app && npm test                        # 45 tests
cd contracts && npm install && npm test   # 13 tests
bash scripts/build-site.sh && node scripts/serve-site.mjs   # the whole site on :4180
```

Node 22.23.4 or newer. No key or secret belongs in this repository ([SECURITY.md](SECURITY.md)).

| Folder | What is in it |
|---|---|
| [`contracts/`](contracts) | The contracts, their tests and the deployment records |
| [`app/`](app) | The app, and the scripts that made the recorded runs |
| [`evidence/`](evidence) | The on-chain checker, and the script that writes PROOF.md |
| [`landing/`](landing) | The home page, the judge page and the demo |
| [`docs/`](docs) | [Proof](docs/PROOF.md), [confidentiality](docs/CONFIDENTIALITY.md), [path to production](docs/PRODUCTION.md), [Slither](docs/SLITHER.md), [the checks](docs/verify.md) |

Built for the BNB Privacy Hackathon, Zama track. [MIT](LICENSE).
