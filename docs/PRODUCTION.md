# Path to production

## Ready today, on testnet

| | Evidence |
|---|---|
| The full loop on Venus's real testnet market: deposit, supply, share, withdraw with interest | [PROOF.md](PROOF.md), re-checked with no keys by `node evidence/verify.mjs` |
| Amounts are not on chain | The same script searches every recorded deposit, settlement and claim for them |
| The deployed contracts are this repository's source | Exact Sourcify match for all four |
| Contract behaviour, including Venus failing | 13 tests on Zama's local FHE network |
| Static analysis | Slither in CI, 0 high, the rest explained in [SLITHER.md](SLITHER.md) |
| The app | Unit tests, type checks and a build in CI. Two browser wallets shared, deposited and withdrew on testnet |

## Before real money

1. **Zama on BNB Chain mainnet.** The contracts need Zama's network on chain 56. We do not control that date.
2. **An external audit** of `VenusBatcher.sol` and `LatticeWrapper.sol`.
3. **Real wallets.** Record the loop with MetaMask and with a phone wallet. Steps: [WALLET_RUN.md](submission/WALLET_RUN.md).
4. **Enough people.** Privacy grows with the number of real deposits in a group. Mainnet should ask for more than two before a
   group is sent, and say how many are in.
5. **Someone to press the button.** Anyone can send a group on or settle it, and today that is a depositor in the app. A small
   public keeper would save people the wait. It would need no special rights.
6. **Going back to public money in the app.** The contract supports turning private U back into U. The app has no button for it yet.
7. **Hosting.** A Content Security Policy and the other security headers.

## More markets

One pair of contracts serves one Venus market. Another Venus market needs a new pair with the same code. Markets outside Venus
need a new adapter. None of that is built.

## Out of scope

Hiding who deposits. Lattice hides amounts, not addresses ([CONFIDENTIALITY.md](CONFIDENTIALITY.md)).
