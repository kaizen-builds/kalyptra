# Real wallet run

The 21 Dec in-app run used an injected test wallet that signs in Node. It is not MetaMask. This page is the
checklist for the same flow with a real wallet, so the README can say "tested with MetaMask" honestly.

Do it on the production site, https://lattice-vaults.vercel.app, with a wallet that holds only test funds.

## Before you start

- MetaMask (desktop extension, or the MetaMask app's own browser on a phone) on BNB Smart Chain testnet, chain 97
- Test BNB for gas from the [BNB Chain testnet faucet](https://www.bnbchain.org/en/testnet-faucet)
- No seed phrase, private key or personal tab on screen if you record it

On a phone with no wallet extension, tap Connect wallet, then **Open in MetaMask** or **Open in Trust Wallet**. The page
opens inside the wallet's browser. On a desktop with no extension, Connect shows a WalletConnect QR (Reown). It has not
been recorded in a run yet, so try it too and note whether it paired.

## Steps, and what to write down

| # | In the app | Expect | Write down |
|---|---|---|---|
| 1 | Connect wallet | Address in the top bar, BNB testnet | wallet address |
| 2 | Get test USDC | Wallet asks once, then a balance | tx hash |
| 3 | Shield into private cUSDC (a round number, it is public) | Approve, then shield | both tx hashes |
| 4 | Ploutos, Deposit | Refused: NotEligible, no transaction | "refused, no tx" |
| 5 | Hestia, Deposit 50 | Allow the vault for 10 minutes, then the encrypted deposit | both tx hashes |
| 6 | Open the deposit on BscScan | Your address, the vault, the time. No 50 | "no amount in calldata" |
| 7 | Hestia, Exit | Refused: Locked, no transaction | "refused, no tx" |
| 8 | Portfolio, Reveal position | Sign a permit, the position decrypts to 50 | "decrypted 50" |
| 9 | Optional, after the 1-day lock: Exit | Payout = principal + yield paid - exit fee | tx hash |

## Record it

Save the results as `contracts/deployments/wallet-run.json` in this shape, then run `node evidence/proof.mjs`. The
"Real wallet in the app" section of [PROOF.md](../PROOF.md) is rebuilt from it.

```json
{
  "wallet": "MetaMask 12.x, desktop Chrome",
  "device": "desktop 1440 px",
  "date": "2026-12-22",
  "build": "the Build id in the app footer",
  "steps": [
    { "step": "Get test USDC", "tx": "0x..." },
    { "step": "Shield 100 cUSDC", "tx": "0x..." },
    { "step": "Deposit into Ploutos", "result": "refused NotEligible, no transaction" },
    { "step": "Encrypted deposit of 50 into Hestia", "tx": "0x..." },
    { "step": "Exit inside the lock", "result": "refused Locked, no transaction" },
    { "step": "Reveal position", "result": "decrypted 50.00 cUSDC" }
  ]
}
```
