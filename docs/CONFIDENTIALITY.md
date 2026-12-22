# What stays private

In one sentence: **how much you hold is encrypted; who you are, which vault you use and when are public.** Lattice hides
amounts. It does not make anyone anonymous.

## Who can read what

| Data | Encrypted | Who can read it |
|---|---|---|
| Your deposit, position, interest and payout | Yes | You, the vault's named auditor if it has one, and anyone you share with until you take it back or it runs out |
| Your private token balance | Yes | You. Sharing a position does not share this |
| Whether a deposit met the minimum | Yes | You |
| A vault's reserve and the fees it collected | Yes | Its curator |
| What a demo vault's strategy holds | Only its hash is public | The curator, and whoever they give the document to |
| An Aphrodite batch's total | No | Everyone, once the batch closes. Venus has to receive a real amount |
| Turning tokens into their private form, and back | No | Everyone |
| Your address, the vault, the time, your unlock time | No | Everyone |
| A vault's terms, approved list, auditor and depositor count | No | Everyone |
| Who you share access with, and until when | No | Everyone. The number itself stays sealed |

## What can still be worked out

- **Matching amounts.** Turn exactly 1,000 into private tokens and deposit a minute later, and those two public facts tell
  a story. Do the first step early and in a round number.
- **Small batches.** Alone in an Aphrodite batch, the public total is your amount. With two wallets, each can work out the
  other's. A lone deposit can only be sent to Venus after a longer wait, so others have time to join.
- **Very small deposits elsewhere.** The refund for a deposit under the minimum looks the same as any other deposit.
  Only you can tell.
- **Leaving.** Turning private tokens back into public ones shows that amount.

## What you have to trust

- **Zama's network.** Decryption keys are split across a threshold of parties. No single one can decrypt alone. Enough of
  them together could. Decryption also needs Zama's relayer to be up.
- **The vault's auditor.** Hestia and Ploutos each name one, shown before you deposit. Their access to positions is
  permanent. They cannot move funds. Aphrodite has none.
- **The token's owner.** Zama's cUSDC wrapper has an owner who can upgrade it, pause it, block addresses and add observers
  who can decrypt balances and transfers
  ([source](https://github.com/zama-ai/protocol-apps/blob/main/contracts/wrapper/src/wrapper/ConfidentialWrapper.sol)). We have
  not checked whether the testnet token has observers.
- **A 10-minute permission.** ERC-7984 has no per-amount allowance, so a deposit lets the vault contract move your private
  tokens for 10 minutes. The contract only pulls the exact encrypted amount. If it had a bug, your whole private balance
  would be at risk in that window.
- **Unaudited code.** Nobody outside the team has audited the contracts.

## What Lattice does not do

There is no server, no account and no analytics on amounts. Plain numbers exist only in your browser.
