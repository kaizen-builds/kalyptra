# Proof on chain

<!-- Written by evidence/proof.mjs from contracts/deployments/*.json. Do not edit by hand. -->

Every transaction below is on BNB Chain testnet (chain 97). Open any of them on BscScan and look for the amount. Strategies are mocks, the APY is simulated, and nothing here is audited.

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
| Lattice deposit into Hestia | The wallet, the vault and the time. The amount is a Zama FHE ciphertext | [`0xee85…8450`](https://testnet.bscscan.com/tx/0xee85880484fdeec13278dcba2177794e512869bb589d77001f57925925328450) |

## Contracts

| Contract | Address | Deployed |
| --- | --- | --- |
| Vault contract | [`0x4da3…1b7e`](https://testnet.bscscan.com/address/0x4da3608311408e4662ad9843364a87bca9411b7e) | [`0x56e6…956a`](https://testnet.bscscan.com/tx/0x56e64d5b56812f966557af1a3060ba8268ff2296ecfa87867bc885e29a42956a), block 149651284 |
| cUSDC (Zama ERC-7984 wrapper) | [`0xbD87…9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |  |
| USDCMock | [`0xF468…24DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) |  |
| Curator | [`0xcF5B…EF9A`](https://testnet.bscscan.com/address/0xcF5B17894160Dd4302ade1159dE75A3a3705EF9A) |  |
| Demo auditor | [`0x9558…5501`](https://testnet.bscscan.com/address/0x9558A770BE5013A702B4086112d7Cf8776655501) |  |

Source: Sourcify **exact match**, https://sourcify.dev/server/v2/contract/97/0x4da3608311408e4662ad9843364a87bca9411b7e

## Vaults

| Vault | Simulated APY | Lock | Entry | Created | Reserve funded |
| --- | ---: | --- | --- | --- | --- |
| Hestia | 4.80% | 1 day | Open to all | [`0xd5ad…dd82`](https://testnet.bscscan.com/tx/0xd5adc8b47046085796683a436b3f2e6236b294234fc31a9d46bc19a1688cdd82) | [`0x56e5…b292`](https://testnet.bscscan.com/tx/0x56e58008f6d879cf8b8aed15563df91cde7e9f1be72d1292903718db4c7ab292) |
| Ploutos | 9.50% | 30 days | Approved only | [`0x0de4…8b46`](https://testnet.bscscan.com/tx/0x0de488697f0167ee020bbaa3273a6d4b8802b4fa5d83db111a4403aa06978b46) | [`0xf034…7ff7`](https://testnet.bscscan.com/tx/0xf0344caef5caa5d7e645e4172c0a49bae0b98b4429eecdd91aeb19cbbcb07ff7) |
| Hermes | 14.00% | 7 days | Approved only | [`0xa7e3…1f75`](https://testnet.bscscan.com/tx/0xa7e3149b8ebb8e7093378c96503cba8effe50b481473cc499d363ade82aa1f75) | [`0xf03f…a970`](https://testnet.bscscan.com/tx/0xf03fef9b758ba3393c2e3bfc87562ca7b3f46997a5055ab29d960ee7965ba970) |
| Dokime | 14.00% | 2 minutes | Open to all | [`0x2e86…d534`](https://testnet.bscscan.com/tx/0x2e86f92c188733bebd5a9b2c57fac10c3cbef01c0fc055b2f71756630b65d534) | [`0x3ee6…5f3b`](https://testnet.bscscan.com/tx/0x3ee6a5928959450dc6960d4068bba58c8c450c78add1513366c77cf410425f3b) |

## Fresh-wallet run, 2026-12-20

app/scripts/gate-live-run.mjs with Zama's official SDK (@zama-fhe/sdk, Node relayer), fresh wallets.

| Step | What it shows | Transaction |
| --- | --- | --- |
| `refusal-not-eligible` | stranger deposits into gated Ploutos, reverts NotEligible | [`0xbe51…dc00`](https://testnet.bscscan.com/tx/0xbe51adac03ac03ef4a524d3e6e3aedcb25bec681116bbd16f94a42f325c5dc00) |
| `deposit-under-minimum` | 5 cUSDC into Hestia (min 10): refunded in full, lastTicketOk decrypts false, position 0 | [`0x0b8f…5a6c`](https://testnet.bscscan.com/tx/0x0b8f2092b7453c1e3d03120814362c0a0d6f3dcb6eb646f9669d69ab4d3e5a6c) |
| `deposit-hestia` | 500 cUSDC encrypted, position decrypts 500, lastTicketOk true | [`0xee85…8450`](https://testnet.bscscan.com/tx/0xee85880484fdeec13278dcba2177794e512869bb589d77001f57925925328450) |
| `deposit-ploutos` | 1000 cUSDC encrypted, position decrypts 997.5 after 0.25% entry fee | [`0xd838…14d7`](https://testnet.bscscan.com/tx/0xd8387ca9646cca89482c13d303a4cb10ed268824f95881171840f45fa71714d7) |
| `auditor-reads-hestia` | named auditor decrypts the fresh wallet's Hestia position: 500000000 base units | read off chain, no transaction |
| `curator-reads-reserve` | curator decrypts Hestia reserve: 500000000 base units | read off chain, no transaction |
| `refusal-locked-exit` | exit Hestia before 1-day lock, reverts Locked | [`0x3674…9584`](https://testnet.bscscan.com/tx/0x36743de789288d473ba8bb2bddc1f385840df1c0b2166277aacd9b4c698b9584) |
| `refusal-no-position` | exit Hermes with no position, reverts NoPosition | [`0xaa80…d9ad`](https://testnet.bscscan.com/tx/0xaa80dbce708810f43cc612077fd8c15667f5565360e11a50e290ee49d56ad9ad) |
| `deposit-dokime` | 100 cUSDC into Dokime proof vault (2-minute lock) | [`0x64be…f8f6`](https://testnet.bscscan.com/tx/0x64be6b8e6ffdc3c5388645d12e8e17bcaafe4cf29efd060459bc1b7a4e68f8f6) |
| `exit-dokime` | exit after lock: principal minus 0.10% exit fee (2 minutes of simulated yield rounds to 0 ppm), position decrypts 0 | [`0xc227…72de`](https://testnet.bscscan.com/tx/0xc2270c65bbe171a2b2a8d2271a3136602fdd5ecc5960bed1d8d21fa0973a72de) |

## Read access you give and take back, 2026-12-21

Through Zama's ACL at [`0x9Ada…ac36`](https://testnet.bscscan.com/address/0x9Adac873Ae2f737AF011f0778305Cff0B220ac36). The holder [`0xF0e2…72Ae`](https://testnet.bscscan.com/address/0xF0e2EBE14b7e8F8b74C6f5A982D647BA6fD072Ae) grants [`0x6259…CC1B`](https://testnet.bscscan.com/address/0x625908eAF1df8873346D0E81cdB77dD41f58CC1B) read access, then revokes it.

| Step | Result | Transaction |
| --- | --- | --- |
| `before-grant` | read refused, no active access | off chain read |
| `grant` | expires 2026-12-21T04:49:19.209Z | [`0x47a0…51b0`](https://testnet.bscscan.com/tx/0x47a04c5f1a451107616b000b0734002223762fa10472266680c65d1c725a51b0) |
| `auditor-reads` | auditor decrypts 170 cUSDC | off chain read |
| `revoke` | access removed | [`0xf214…3c7d`](https://testnet.bscscan.com/tx/0xf214e93b73356d842b2ca7e5d41c9ef28be909491efa60440d421e781e443c7d) |
| `after-revoke` | read refused, no active access | off chain read |
| in the app, desktop 1280 | 170.00 cUSDC while active; refused after revoke | [`0x41e0…a217`](https://testnet.bscscan.com/tx/0x41e02d81fc6ae4ee680757cd3e85c3960a5b2cd9f7b75dda88d26b256a92a217) grant, [`0xec9c…ad6c`](https://testnet.bscscan.com/tx/0xec9cfaa9cb80059fcf888e4caad67b7ddb58a2aecfaa528574540298698dad6c) revoke |
| in the app, mobile 390 | 170.00 cUSDC while active; refused after revoke | [`0x4f99…098e`](https://testnet.bscscan.com/tx/0x4f9917a670277ec3584fc8dc3f3d537566f7f9c6468282d982b54c7cd2c4098e) grant, [`0xc82a…b1d1`](https://testnet.bscscan.com/tx/0xc82acb64c8c006de2d600cbc71026f1436d3c7252965d16cd6303233c945b1d1) revoke |

## Real wallet in the app

Not recorded yet. The 21 Dec in-app run used an injected test wallet, not MetaMask itself. Steps to record a real-wallet run: [WALLET_RUN.md](WALLET_RUN.md).
