# Proof on chain

<!-- Written by evidence/proof.mjs from contracts/deployments/*.json. Do not edit by hand. -->

Every transaction below is on BNB Chain testnet (chain 97). Open any of them on BscScan and look for the amount. Strategies are mocks with a simulated APY, except the Venus vault, and nothing here is audited.

## Re-check it yourself

No keys, no gas, no installs. Node 22 or newer.

```sh
git clone https://github.com/kaizen-builds/lattice && cd lattice
node evidence/verify-gate.mjs   # re-reads the vault contract, its terms and every transaction below
node evidence/proof.mjs --check # this page matches the records
```

Behind a proxy, add `NODE_USE_ENV_PROXY=1`. To use your own node, set `RPC_BSC_TESTNET`. To replay the whole run with new wallets, see [REDEPLOY.md](REDEPLOY.md): it needs a funded deployer key.

## The contrast

| Deposit | What anyone sees on BscScan | Transaction |
| --- | --- | --- |
| Venus vUSDT supply, plain USDT | 100 USDT, in the transfer and the Mint event | [`0xf2e4…2bb4`](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4) |
| Lattice deposit into Hestia | The wallet, the vault and the time. The amount is a Zama FHE ciphertext | [`0x4b69…ea2e`](https://testnet.bscscan.com/tx/0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e) |

## Contracts

| Contract | Address | Deployed |
| --- | --- | --- |
| Vault contract | [`0xb6ca…352a`](https://testnet.bscscan.com/address/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a) | [`0x2b75…2467`](https://testnet.bscscan.com/tx/0x2b75d0634b9bad89708d64a499563bce2f9ab1eac3d57554020500a3b72c2467), block 149798530 |
| cUSDC (Zama ERC-7984 wrapper) | [`0xbD87…9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |  |
| USDCMock | [`0xF468…24DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) |  |
| Curator | [`0xcF5B…EF9A`](https://testnet.bscscan.com/address/0xcF5B17894160Dd4302ade1159dE75A3a3705EF9A) |  |
| Demo auditor | [`0x9558…5501`](https://testnet.bscscan.com/address/0x9558A770BE5013A702B4086112d7Cf8776655501) |  |

Source: Sourcify **exact match**, https://sourcify.dev/server/v2/contract/97/0xb6ca49e675d29be4a44d6afc1ee47e8d8342352a

## Vaults

| Vault | Simulated APY | Lock | Entry | Created | Reserve funded |
| --- | ---: | --- | --- | --- | --- |
| Hestia | 4.80% | 1 day | Open to all | [`0x419c…c98e`](https://testnet.bscscan.com/tx/0x419cd7c403b531bc921c645024c8c75b5b85df7566da669383821c894c7fc98e) | [`0x3357…dcf9`](https://testnet.bscscan.com/tx/0x33577f85cdfa1d38e6576e66e518e7d740294a87d185dbee5c3849c9adf8dcf9) |
| Ploutos | 9.50% | 30 days | Approved only | [`0xf202…4f56`](https://testnet.bscscan.com/tx/0xf202c8efa52430e639df3f2cfe809cc7ea11894e9787c4b45875a08c2a984f56) | [`0x1863…61f2`](https://testnet.bscscan.com/tx/0x1863e9f2f8faa204270bd46a9589a1a93dfd2c3c14d7c7b4ad6de1bbfc1761f2) |
| Hermes | 14.00% | 7 days | Approved only | [`0xfbbb…3563`](https://testnet.bscscan.com/tx/0xfbbb0fb16b22fb3256c2a4402c45b247440067f88fdc28b549a05944716f3563) | [`0x4ee8…ddf0`](https://testnet.bscscan.com/tx/0x4ee804a92b258fa5f10f2cc00e26c04a5be5cc595e049fd6c411ec2cbbf2ddf0) |
| Dokime | 14.00% | 2 minutes | Open to all | [`0x69c4…3083`](https://testnet.bscscan.com/tx/0x69c49766a437a47ca7f5b8c1026cddc3c1310bf2f7db55995a8a3d6101513083) | [`0x2ca4…bcbe`](https://testnet.bscscan.com/tx/0x2ca486b9986bce9596af33d690a4cdeb1c0005656de99cb44d43818d3ef9bcbe) |

## Fresh-wallet run, 2026-12-21

app/scripts/gate-live-run.mjs with Zama's official SDK (@zama-fhe/sdk, Node relayer), fresh wallets.

| Step | What it shows | Transaction |
| --- | --- | --- |
| `refusal-not-eligible` | stranger deposits into gated Ploutos, reverts NotEligible | [`0x595b…feb6`](https://testnet.bscscan.com/tx/0x595b882330a364d2c5764cbc275cdadb1f5974c5ffb253246e553215144dfeb6) |
| `deposit-under-minimum` | 5 cUSDC into Hestia (min 10): refunded in full, lastTicketOk decrypts false, position 0 | [`0x3093…5e33`](https://testnet.bscscan.com/tx/0x309371d0745b50307a569b67a1b0c753d3e5b157b2abd41b816c3e3173945e33) |
| `deposit-hestia` | 500 cUSDC encrypted, position decrypts 500, lastTicketOk true | [`0x4b69…ea2e`](https://testnet.bscscan.com/tx/0x4b697e1def532aa5314e3b64394ac0365d088db3ff0e63ba462b6aac846fea2e) |
| `deposit-ploutos` | 1000 cUSDC encrypted, position decrypts 997.5 after 0.25% entry fee | [`0x77e4…11ee`](https://testnet.bscscan.com/tx/0x77e49cb0a987da497367c13302ae3a13f91f54f11a569be99d4596d0a5bf11ee) |
| `auditor-reads-hestia` | named auditor decrypts the fresh wallet's Hestia position: 500000000 base units | read off chain, no transaction |
| `curator-reads-reserve` | curator decrypts Hestia reserve: 500000000 base units | read off chain, no transaction |
| `refusal-locked-exit` | exit Hestia before 1-day lock, reverts Locked | [`0x0c0b…4825`](https://testnet.bscscan.com/tx/0x0c0bce858d80930f6640cdbcca4b8119bfd75e45a1176dd3197ff0c454d04825) |
| `refusal-no-position` | exit Hermes with no position, reverts NoPosition | [`0x37e3…7932`](https://testnet.bscscan.com/tx/0x37e34474dfd25593547749711e25886bfb7135efff96e036f249476ee9217932) |
| `deposit-dokime` | 100 cUSDC into Dokime proof vault (2-minute lock) | [`0xe56c…60d1`](https://testnet.bscscan.com/tx/0xe56c1cb55762c786dd4d2f40b3959627494bce3021c3de167fab2a5cdde360d1) |
| `exit-dokime` | exit after lock: principal plus simulated yield minus 0.10% exit fee, position decrypts 0 | [`0x469d…3f77`](https://testnet.bscscan.com/tx/0x469d37aee991f1ed911ce87bb59eb4f128e0ac55d6e8a1138a429a26f15d3f77) |

## Read access you give and take back, 2026-12-21

Through Zama's ACL at [`0x9Ada…ac36`](https://testnet.bscscan.com/address/0x9Adac873Ae2f737AF011f0778305Cff0B220ac36). The holder [`0xB654…eE05`](https://testnet.bscscan.com/address/0xB654dE433Cb176293A9c0bFA5D2A7Cb61959eE05) grants [`0x9558…5501`](https://testnet.bscscan.com/address/0x9558A770BE5013A702B4086112d7Cf8776655501) read access, then revokes it.

| Step | Result | Transaction |
| --- | --- | --- |
| `before-grant` | read refused, no active access | off chain read |
| `grant` | expires 2026-12-21T18:20:29.025Z | [`0x5710…9bdf`](https://testnet.bscscan.com/tx/0x57105b65c5780523b1e3a4ab75888f4a2c32e0376a7b08ffa63eb7e378c79bdf) |
| `auditor-reads` | auditor decrypts 500 cUSDC | off chain read |
| `revoke` | access removed | [`0xc4d3…3d04`](https://testnet.bscscan.com/tx/0xc4d3b5957fa7a4507a13e2e6e203aa69c365cf2166fc6ab186598fa5ed2e3d04) |
| `after-revoke` | read refused, no active access | off chain read |

The same flow also ran in the app, on the earlier gate before the redeploy:

| Run | Result | Transactions |
| --- | --- | --- |
| in the app, desktop 1280 | 170.00 cUSDC while active; refused after revoke | [`0x41e0…a217`](https://testnet.bscscan.com/tx/0x41e02d81fc6ae4ee680757cd3e85c3960a5b2cd9f7b75dda88d26b256a92a217) grant, [`0xec9c…ad6c`](https://testnet.bscscan.com/tx/0xec9cfaa9cb80059fcf888e4caad67b7ddb58a2aecfaa528574540298698dad6c) revoke |
| in the app, mobile 390 | 170.00 cUSDC while active; refused after revoke | [`0x4f99…098e`](https://testnet.bscscan.com/tx/0x4f9917a670277ec3584fc8dc3f3d537566f7f9c6468282d982b54c7cd2c4098e) grant, [`0xc82a…b1d1`](https://testnet.bscscan.com/tx/0xc82acb64c8c006de2d600cbc71026f1436d3c7252965d16cd6303233c945b1d1) revoke |

## In the app, with a browser wallet, 2026-12-21

The app itself in Chromium with an injected test wallet that signs in Node with a key kept outside this repository. Not MetaMask. Current gate, two fresh wallets.

| Step | desktop 1280, [`0xF6cF…8B98`](https://testnet.bscscan.com/address/0xF6cF34C03A6897551bCebc2c30aC378E7C8F8B98) | mobile 390, [`0x1977…94eE`](https://testnet.bscscan.com/address/0x1977E469C4486e9674010C7b64De86BA8a8094eE) |
| --- | --- | --- |
| Get test USDC | [`0xda5a…3b8f`](https://testnet.bscscan.com/tx/0xda5aec18e2f10e1ba8596a71e6a79b4f809fb55feffb01bbae70be1a802d3b8f) | [`0x79e6…e65e`](https://testnet.bscscan.com/tx/0x79e60f152c20b61e763f0f28d22241f337e8bff1a57b4258715e68a26b97e65e) |
| Approve the wrapper | [`0x537d…fd37`](https://testnet.bscscan.com/tx/0x537db6f044307b069e6e6f881ecd858df288d9668c7942b8288cbfc1bdecfd37) | [`0xad13…b438`](https://testnet.bscscan.com/tx/0xad132d603f36c19fe815a709ef8f7d0aa36a260ad9359899d0beb30c0a9bb438) |
| Shield into cUSDC (public) | [`0x746c…0dab`](https://testnet.bscscan.com/tx/0x746c818ab48291d53fb1a5e68beef664bfd55a49012acbd25e47516e94a70dab) | [`0x1b16…c2b5`](https://testnet.bscscan.com/tx/0x1b16694630dac8eec776ba2c6290994baa523fb66b768d26214e1ad721c7c2b5) |
| Allow the vault contract for 10 minutes | [`0xfd8b…3131`](https://testnet.bscscan.com/tx/0xfd8b7aed6f859c8d4b8749721e1e09418c892ccd79d596c2182ff63c60bc3131) | [`0xd3be…2664`](https://testnet.bscscan.com/tx/0xd3bed10f0fde7eb0e2824058189b29a971f21e0ea567167eb58c9c1487e82664) |
| Encrypted deposit into Hestia | [`0x2a80…0e8d`](https://testnet.bscscan.com/tx/0x2a803124d1e7403a69a14f08282332642b6e8559b57b9bc1b0ac73c467900e8d) | [`0x22f8…6ecd`](https://testnet.bscscan.com/tx/0x22f8e170186d2a445686adf181bea1e37d5c3c96872b8197b7921b95a0cc6ecd) |
| Position, decrypted | 50.00 cUSDC, through shared access | 25.00 cUSDC |
| Share read access, then revoke | [`0x04a9…5274`](https://testnet.bscscan.com/tx/0x04a97509cd0b8ba6e695e57b3be7b5ec972ea20f619a5efdca61a4d8c2b05274) grant, [`0xbf38…49b8`](https://testnet.bscscan.com/tx/0xbf387f6bf15e5c1eb498e2be305b4e50ceb44963d6c6d1f7ebc2f3d03d0249b8) revoke | [`0x274d…6f6d`](https://testnet.bscscan.com/tx/0x274db3d8982eb60ad566acaa20ad8182f9a857ab61309f8fcb5d76ef60506f6d) grant, [`0xb102…c225`](https://testnet.bscscan.com/tx/0xb1020f9463be05181eb4936e392dd256f0ed7da464a2b76b0d19d13b60c8c225) revoke |
| What the auditor read | 50.00 cUSDC while active; refused before the grant and after the revoke | 25.00 cUSDC while active; refused before the grant and after the revoke |

## Real wallet in the app

Not recorded yet. The 21 Dec in-app run used an injected test wallet, not MetaMask itself. Steps to record a real-wallet run: [WALLET_RUN.md](WALLET_RUN.md).
