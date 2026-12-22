# What stays private

In one sentence: **how much you hold is encrypted. Who you are, and when you act, is public.** Lattice hides amounts. It
does not make anyone anonymous.

## Who can read what

| Data | Encrypted | Who can read it |
|---|---|---|
| How much you deposit, hold and withdraw | Yes | You, and anyone you share your position with |
| Your private balance outside the vault | Yes | You. Sharing a position does not share this |
| The total of each group of deposits or withdrawals | No | Everyone, once it is sent on. Venus has to receive a real number |
| Making money private | No | Everyone |
| Your address, the vault, the time, how many wallets joined | No | Everyone |
| Who you share with, and until when | No | Everyone. The amount itself stays encrypted |

## What can still be worked out

- **Alone in a group.** The public total is your amount. A lone deposit waits 10 minutes instead of 2, so others have time to
  join, and you can leave before it is sent.
- **Two in a group.** Each can subtract their own amount from the total and learn the other's.
- **A crowd that isn't one.** Anyone can join with zero, or with many wallets. The wallet count is not a promise.
- **Matching amounts.** Make exactly 1,000 private and deposit a minute later, and those two public facts tell a story. Do
  the first step early and in a round number.

## Sharing

You give one address the right to read your vault share, until a date you pick. It goes through Zama's own access contract,
not through Lattice.

- They can read. They can never move anything.
- It covers your share in this vault, past amounts included. It does not cover your private balance.
- Taking it back stops the next read. It cannot undo what they already saw.
- The shortest time Zama allows is one hour. The app offers 1, 7 or 30 days.

## What you have to trust

- **Zama's network.** Decryption keys are split between several parties. No single one can decrypt. Enough of them together
  could. Reading an amount also needs Zama's relayer to be up.
- **Venus.** The money sits in Venus's market. If Venus has a problem, so does the vault.
- **Unaudited code.** Nobody outside the team has audited the contracts.

Nobody has to be trusted to run the vault. It has no owner, and anyone can send a group on or settle it.

## What Lattice does not do

There is no Lattice server and no account. Plain numbers exist only in your browser. The list of addresses
you shared with is kept in your browser too.
