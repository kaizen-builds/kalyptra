# Confidentiality design

The one-sentence version: **balances and amounts are encrypted; addresses,
timing and entry/exit amounts are public.** Lattice is amount-privacy, not
anonymity, and the UI says so wherever it matters.

## Who can decrypt what

| Data | Encrypted? | Who can read it | Notes |
|---|---|---|---|
| Wallet cUSDC balance | Yes | Holder only | EIP-712 permit + re-encryption to an ephemeral key |
| Vault balance | Yes | Holder only (+ vault contract computes on it) | Never publicly decryptable |
| Private send amount | Yes | Sender and recipient (via their balances) | Parties + timing public |
| Payroll salary (per line) | Yes | Employer and that employee | Roster, run timing, headcount public |
| Payroll total | In browser only | Employer | Never sent on-chain in plaintext |
| Claim amount | Yes | Funder; claimant after redemption | Existence, funder, binding, expiry public |
| Claim secret | Client-side only | Link holder | Chain stores `keccak256(secret)`; secret travels in URL fragment |
| Proof-of-funds result | One bit revealed | Everyone | `balance ≥ threshold` yes/no; balance itself never disclosed |
| Proof threshold / holder / expiry | No | Everyone | Verifier chooses the threshold |
| Shield amount | No | Everyone | Public ERC-20 wrap |
| Unshield amount | No | Everyone | Revealed at finalize step |
| Addresses, tx timing, gas payer | No | Everyone | Graph is public |

The same table, measured on chain for every amount from the 18 Dec run on the earlier payments contract, with a stranger wallet added:
[EVIDENCE.md, who can decrypt each amount](EVIDENCE.md#who-can-decrypt-each-amount-live). The stranger is
allowed on none of them, and Zama's relayer refuses the stranger's decryption request.

## Inference and disclosure risks (stated, not hidden)

- **Repeated proofs binary-search a balance.** Each proof reveals one bit;
  a verifier asking at many thresholds can narrow the balance down. Ask
  once, at the threshold that matters. Funds lock during each proof, which
  makes rapid-fire probing expensive but not impossible.
- **Entry/exit correlation.** Shielding 1,000 and unshielding 999.50 an
  hour later tells a story even though everything between was encrypted.
  This is inherent to wrapper designs; Lattice does not claim otherwise.
- **ACL grants are permanent.** Handles granted to an employee, claimant or
  the public (proof bit) stay decryptable forever. Revocation means moving
  to a fresh handle and not granting it.
- **Operator windows.** Funding the vault requires an ERC-7984 operator
  grant: unlimited amount until expiry. Lattice requests 10 minutes and
  warns in the UI. During that window, vault-contract compromise = wallet
  risk. Prefer pre-funding over repeated grants.
- **Claim links are cash.** Bound + ephemeral-signed redemption stops
  mempool redirection, not link forwarding. Anyone holding the link can
  redeem to the bound address (or their own if unbound).
- **Key trust.** Confidentiality rests on Zama's threshold KMS and
  coprocessors, and on relayer availability for decryption. No single
  party decrypts alone; a threshold collusion would break amount privacy.
  Testnet relayer is shared and keyless.
- **Token owner powers.** Lattice uses Zama's official cUSDC wrapper,
  which Lattice does not control. In Zama's published source
  ([`ConfidentialWrapper.sol`](https://github.com/zama-ai/protocol-apps/blob/main/contracts/wrapper/src/wrapper/ConfidentialWrapper.sol))
  the wrapper's owner can upgrade it, pause transfers, block addresses,
  and add **observers** who can decrypt every value the wrapper holds
  access to (wallet balances and transfer amounts). We have not verified
  whether the deployed testnet token has any observers configured. Values
  only the vault holds access to (vault balances) are outside that reach.
- **Metadata.** Payroll roster and timing are public by design, employees
  can see they were paid in the same run as colleagues, just not how much.
  If roster privacy matters, that is a different product.

## What Lattice deliberately does not do

- No backend, no employee-PII database, no analytics on amounts.
- No API or agent surface, the browser is the only client, plaintext stays
  there.
- No delegated decryption of exact balances as a "proof", that reveals
  the number, which is the thing proof-of-funds exists to avoid.
