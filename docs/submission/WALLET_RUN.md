# Real wallet run

The recorded app runs used a test wallet in a real browser. It is not MetaMask. This is the checklist for the same flow with a
real wallet, so the README can say so honestly.

Do it on https://lattice-vaults.vercel.app, with a wallet that holds only test funds.

## Before you start

- MetaMask (desktop, or its own browser on a phone) on BNB Smart Chain testnet, chain 97
- Test BNB for fees from the [BNB Chain testnet faucet](https://www.bnbchain.org/en/testnet-faucet)
- A second address to share with. Any wallet of yours will do
- No seed phrase, private key or personal tab on screen if you record it

On a phone, tap Connect wallet, then **Open in MetaMask** or **Open in Trust Wallet**. On a desktop with no extension, Connect
shows a QR for a phone wallet. That has not been recorded either, so note whether it paired.

## Steps, and what to write down

| # | In the app | Expect | Write down |
|---|---|---|---|
| 1 | Connect wallet | Your address in the app, BNB testnet | the address |
| 2 | Vault, Get 100 private test U | Up to three prompts | the last tx |
| 3 | Deposit privately | One signature step and one transaction | the tx |
| 4 | Open it on BscScan | Your address, the vault, the time. No 100 | "no amount" |
| 5 | Wait, then Send it to Venus, Finish the deposit, Get my private share | A countdown, then three buttons, one after another | each tx |
| 6 | My position, Reveal | About 100 U. It hides itself after 30 seconds | the amount |
| 7 | Share my position, 1 day, with your second address | "Can read until", and a link to copy | the tx |
| 8 | Open the link with the second wallet, Read it | The same amount | "read" |
| 9 | Take it back, then Read it again | Refused. It can take up to a minute | the tx |
| 10 | Withdraw all, then the same buttons | It is back as private U (cU), with interest | each tx |
| 11 | Turn private U into plain U | Two prompts, then plain U in your wallet. This amount is public | both txs |

Send us the list, or open an issue with it. We add it to the proof page and drop the line that says it is untested.
