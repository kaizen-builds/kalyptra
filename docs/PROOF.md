# Proof on chain

<!-- Written by evidence/proof.mjs from contracts/deployments/*.json. Do not edit by hand. -->

Every transaction below is on BNB Chain testnet, chain 97. Open any of them on BscScan and look for the amount. The
amounts in these tables come from our own records. We tell them so you can check they are not on chain.

```sh
git clone https://github.com/kaizen-builds/lattice && cd lattice
node evidence/verify.mjs          # re-reads every contract and transaction here. No keys, no installs
node evidence/proof.mjs --check   # this page matches the records
```

## The same 250 U, twice

U is United Stables, a dollar stablecoin with its own market on Venus. Here it is free test money.

| Deposit | What anyone can read | Transaction |
|---|---|---|
| Straight into Venus | **250 U**, in the call, the transfer and Venus's event | [`0xdc54…83bf`](https://testnet.bscscan.com/tx/0xdc5443206863c5831c45e0e466cb1473d524da3e4bae0a776f97aa62e6ba83bf) |
| Through Lattice | A wallet, a vault and a time. The amount is encrypted | [`0x5b5d…ca21`](https://testnet.bscscan.com/tx/0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21) |

## Contracts

| Contract | Address | Deployed |
|---|---|---|
| Private U (cU) | [`0x898da3ff667e6916ef181e5e670b47965ad01044`](https://testnet.bscscan.com/address/0x898da3ff667e6916ef181e5e670b47965ad01044) | [`0xf254…ab62`](https://testnet.bscscan.com/tx/0xf254c6a92d168259d8a48237c1adf6a398bb50eb77215bee1734eef034e4ab62) |
| Private vault share (cvU) | [`0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93`](https://testnet.bscscan.com/address/0x70332e53e0e1d8a88a2736bdcb3cdee1b291bc93) | [`0x197d…36d0`](https://testnet.bscscan.com/tx/0x197dea13ff5d0a059e3b88ced5ccc90d3a1f669fc080c029198434bda16f36d0) |
| Deposits | [`0x3894136fe93c2a236a49efce66889c143b70b30c`](https://testnet.bscscan.com/address/0x3894136fe93c2a236a49efce66889c143b70b30c) | [`0x9240…33d5`](https://testnet.bscscan.com/tx/0x9240c32f088d44de9e6b597cff8f2cb80561a4a22c3366a98a5189a517de33d5) |
| Withdrawals | [`0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec`](https://testnet.bscscan.com/address/0x4c2a6ea4d2f6c5fcd0d0775856ef5d0b588584ec) | [`0xd1e9…ca4c`](https://testnet.bscscan.com/tx/0xd1e9af7d50b1bb3bfb114a57d341fda76485a452c35d63f55a3f46d3f559ca4c) |
| Venus's U market (vU) | [`0x93969F17d4c1C7B22000eA26D5C2766E0f616D90`](https://testnet.bscscan.com/address/0x93969F17d4c1C7B22000eA26D5C2766E0f616D90) | by Venus |
| U, United Stables | [`0x180Bc1a9843A65D4116e44886FD3558515a56A49`](https://testnet.bscscan.com/address/0x180Bc1a9843A65D4116e44886FD3558515a56A49) | by Venus's testnet |

## Two wallets, the full loop, 21 Dec 2026

Run by [`venus-vault-run.mjs`](../app/scripts/venus-vault-run.mjs) with Zama's SDK.

| Step | Wallet A | Wallet B |
|---|---|---|
| Deposit, encrypted | 250 U: [`0x5b5d…ca21`](https://testnet.bscscan.com/tx/0x5b5d3b763942804f0f8b01392155d67940a1b6df723bb583e4c569d3d2afca21) | 100 U: [`0xc97b…c6e4`](https://testnet.bscscan.com/tx/0xc97bac914572b4ebaaa94fe9fd81367ba3749a48e9ebc7d258fe2780d2bec6e4) |
| Sent to Venus as one total | **350 U, public**: [`0xba97…c6de`](https://testnet.bscscan.com/tx/0xba97060030ade9337bc98c3727432be5f1582d8161b51f1a15d46aeaac3bc6de) | same transaction |
| Get a private share | [`0xda13…f504`](https://testnet.bscscan.com/tx/0xda133c210fd2f8cc1b5d744faf85f6b1e2b5f8c5b966b3f6f9d778743b06f504) | [`0xd188…9e81`](https://testnet.bscscan.com/tx/0xd188db1dfbdc9202c499297e88e7cd7bb89d158138d99f796be668e1952a9e81) |
| B asks to read A's balance |  | **refused** by Zama |
| Ask to withdraw, encrypted | [`0x7978…3177`](https://testnet.bscscan.com/tx/0x797802530428b3781bd0702cec2c38497339de2cad721bf111303a9d1e2c3177) | [`0xabc1…a6d0`](https://testnet.bscscan.com/tx/0xabc1bb7bf9ee0d468e04b110f4e0265897d94af5db8e12fbca075c092742a6d0) |
| Taken out of Venus | [`0x00cc…e2d3`](https://testnet.bscscan.com/tx/0x00ccfcdcaeed9111bee4ab72646120769417551b9a5ee9b67d26c858daafe2d3) | same transaction |
| Get private U (cU) back | **250.000033 U**: [`0xb5cf…f630`](https://testnet.bscscan.com/tx/0xb5cfaafceb2526ede240d18dbe159c19a925b04ae82343a58808e2c9a37ff630) | **100.000012 U**: [`0x299b…0cb2`](https://testnet.bscscan.com/tx/0x299b307b79ed3daf6ae33825c148f81053a9e0a6c28938c01b42edb4a13e0cb2) |

## Shared with one reader, then taken back, 22 Dec 2026

Run by [`venus-share-run.mjs`](../app/scripts/venus-share-run.mjs) on this vault. Sharing goes through Zama's access
contract, so no Lattice contract takes part.

| Step | Result | Transaction |
|---|---|---|
| The reader asks before anything is shared | refused | no transaction |
| The owner shares, with an end date |  | [`0x30a7…ec20`](https://testnet.bscscan.com/tx/0x30a79dbbd33942b357e4e3e2b5f705128daa9fda9415f7691dcf63b62b2dec20) |
| The reader asks again | reads the exact number the owner reads | no transaction |
| The owner takes it back |  | [`0x9cb9…ea5d`](https://testnet.bscscan.com/tx/0x9cb9968849ed5c54cffd7bbae63d8a9a87530494f86b31ed9f4c27e57232ea5d) |
| The reader asks once more | refused | no transaction |
| The owner shares again, for about an hour | the reader can read | [`0x2b6a…ae18`](https://testnet.bscscan.com/tx/0x2b6a83b0b84324a3241c00b55484c9be17777a6dc71a2b5092fd83192e39ae18) |
| The hour ends and nobody does anything | **refused**, by itself | no transaction |

## All of it in the app, 22 Dec 2026

The app in Chromium. The wallets are test wallets injected into the browser, not MetaMask. One wallet sent each group on and the other finished it.

| Step | desktop 1280 px | phone 390 px |
|---|---|---|
| Share the position with the other wallet | [`0xe91e…6ace`](https://testnet.bscscan.com/tx/0xe91e1a03073f1a71c94709a6fb370ddb156319ae1cba049ced31944d8e3f6ace) | reads **440.00 U**, the same number |
| Take it back | [`0x2d22…2f80`](https://testnet.bscscan.com/tx/0x2d22330c6c2eb0a60a246b4aa7d54e27d204cb5e8f970d88f2681a07ce0d2f80) | **refused** |
| Deposit, encrypted | 60 U: [`0x1119…ad67`](https://testnet.bscscan.com/tx/0x1119580d3c4b2cef857d0f6ac1fba013bbf403e707a5717608a0460f8042ad67) | 40 U: [`0x558f…f467`](https://testnet.bscscan.com/tx/0x558f38280a00bf43d7ad9c36e503c63e0f852f2f47f28c1ffe63ce55741af467) |
| Sent to Venus as one total | **100 U, public**: [`0x3bf9…8433`](https://testnet.bscscan.com/tx/0x3bf9f49978d454f22f93b8d134106c7e7ee0c62a674f29576ca6d6c8c03f8433) | same transaction |
| Get a private share | [`0x7eed…dea6`](https://testnet.bscscan.com/tx/0x7eed805fbdffa44d1f84c526f72bddf6c8e68f20e96729909ddd0497d0f0dea6) | [`0xf935…fb67`](https://testnet.bscscan.com/tx/0xf9357b47a69c99ee1899929e3a0447c28344e08eab4d07a5de572536abdbfb67) |
| Ask to withdraw | [`0xb4ea…abe9`](https://testnet.bscscan.com/tx/0xb4ea80a83386df74f825e5409920bbf2a22b1ea22108320fd1d219ef9807abe9) | [`0x7005…1384`](https://testnet.bscscan.com/tx/0x70059ff525c5e5766302afdbf6d598e3a1e091b4b82f9931512c31abef211384) |
| Get private U (cU) back | [`0x38e8…a2fc`](https://testnet.bscscan.com/tx/0x38e8e7e9176359f7885a6d421956543a3ade83cbe40b67f8ca4ddfbef0e0a2fc) | [`0x9523…0f74`](https://testnet.bscscan.com/tx/0x9523021ab97b13a9f604ca605ebf8dda64c943ab70851e5418090f6ee4030f74) |

## Private U back into plain U, 23 Dec 2026

The app in Chromium at phone width, with a test wallet injected into the browser, not MetaMask. The second step was refused once on purpose, the page was reloaded, and the app finished it. This step is public by design: plain U is an ordinary token.

| Step | What anyone can read | Transaction |
|---|---|---|
| Ask to turn it back | A wallet and a request | [`0xfcb5…0677`](https://testnet.bscscan.com/tx/0xfcb5174336decd50164f100ac6b33d0fa85a96b6c28c3031afc8e66f0aa90677) |
| Get plain U | **5 U** | [`0x460e…274d`](https://testnet.bscscan.com/tx/0x460ee4f9de90a73cb57288c11976b7d397e25817a7e89539712776cc068b274d) |

## Not proven

- A run with MetaMask or a phone wallet. The app runs used a test wallet in a real browser. Steps to record one:
  [WALLET_RUN.md](submission/WALLET_RUN.md).
- More than two wallets in one group on the real chain.
- Venus refusing a deposit on the real chain. That path is covered by the contract tests only.
