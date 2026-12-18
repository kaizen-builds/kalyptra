# Kalyptra architecture

Kalyptra is encrypted USDC balances and payments on **BNB Smart Chain
testnet (97)** using **Zama FHE**. Five features, one narrow loop:
mint test USDC → shield → private send → recipient decrypts → payroll →
claim link → proof-of-funds → unshield. No API, no agents, no backend.
Plaintext amounts exist only in the user's browser and wallet.

## System diagram

```
┌──────────────────────────── browser (app/) ────────────────────────────┐
│ React + Vite + wagmi          @zama-fhe/react-sdk 3.9.2                │
│ sample mode (labelled)        bscTestnet preset + web() relayer        │
│ CSV parsed locally            encrypt inputs · permits · decrypt       │
└───────┬───────────────────────────────────────────────┬────────────────┘
        │ wallet txs (amounts = ciphertext handles)     │ HTTPS
        ▼                                               ▼
┌──────────────── BSC testnet (97) ────────────────┐  ┌──────────────────┐
│ USDCMock (ERC-20, public)                        │  │ Zama relayer     │
│    │ wrap/shield            ▲ unwrap/unshield    │  │ relayer.testnet. │
│    ▼                        │ (public amount)    │  │ zama.org         │
│ cUSDCMock (ERC-7984 wrapper, official Zama)      │  │ no API key       │
│    ▲ confidentialTransfer / transferFrom         │  └───────┬──────────┘
│    │ (moved handle returned)                     │          │
│ KalyptraVault (this repo)                        │          ▼
│    vault balances · payroll · claims · proofs    │  ┌──────────────────┐
│                                                  │  │ Coprocessors +   │
│ Zama Protocol host contracts: ACL,               │  │ threshold KMS    │
│ FHEVMExecutor, InputVerifier, KMSVerifier        │  │ (off-chain FHE)  │
└──────────────────────────────────────────────────┘  └──────────────────┘
```

FHE operations on-chain are symbolic: `FHE.add(a, b)` checks ACL, derives a
new `bytes32` handle and emits an event; off-chain coprocessors do the real
TFHE computation. The secret key is threshold-shared across the KMS — no
single party decrypts. On-chain values are handles, not ciphertexts.

## Contracts vs. reusing cUSDCMock

**Decision: reuse Zama's official cUSDCMock wrapper; deploy one small
Kalyptra contract.** Private balance and private send are plain ERC-7984
operations on the wrapper (shield/transfer/decrypt/unshield via the SDK)
and need no Kalyptra contract at all. Deploying our own wrapper would split
liquidity/branding from the official token, and OpenZeppelin
confidential-contracts 0.5.3 predates FHEVM 0.14 (`FHE.fromExternal` ACL
semantics changed), so inheriting it needs a compile spike first. Kalyptra
therefore depends on ERC-7984 **interface-only**
(`contracts/contracts/interfaces/IERC7984.sol`).

`KalyptraVault` exists for the three features that need a contract to own
an encrypted handle: payroll, claim links, proof-of-funds. One contract,
not four, because all three share the same escrow balance and ACL
bookkeeping; splitting them would mean cross-contract handle grants for no
security gain at this scope.

| Piece | Where | Notes |
|---|---|---|
| USDCMock / cUSDCMock | Official Zama deployment | 6 decimals, rate 1:1 (verify `rate()` before mainnet) |
| `KalyptraVault.sol` | `contracts/contracts/` | Vault balances, payroll, claims, proofs |
| `IERC7984.sol` | `contracts/contracts/interfaces/` | Interface subset only |
| `MockConfidentialToken.sol` | `contracts/contracts/mocks/` | **Test-only** faithful ERC-7984 semantics for cleartext tests; permissionless mint, never deploy |
| App | `app/` | React + Vite + TS + wagmi + `@zama-fhe/react-sdk` |

Stack pins (exact, lockfiles committed): `@fhevm/solidity` 0.14.9,
`@fhevm/hardhat-plugin-v3` 0.14.2, Hardhat 3, Solidity 0.8.27 (Cancun),
`@zama-fhe/sdk` + `@zama-fhe/react-sdk` 3.9.2. The legacy
`@zama-fhe/relayer-sdk` / `@fhevm/solidity` 0.11 line predates BSC support
and is deliberately not used. Contracts inherit `ZamaBscConfig` (chain 97
and local 31337 for tests).

## FHE constraints that shaped the design

1. **Silent zero transfers.** ERC-7984 transfers never revert on
   insufficient balance. The official cUSDC wrapper moves the full amount
   or **0** (`transferred = FHE.select(success, amount, 0)` in
   [`ERC7984Upgradeable._update`](https://github.com/zama-ai/protocol-apps/blob/main/contracts/wrapper/src/wrapper/token/ERC7984Upgradeable.sol)),
   and returns the `transferred` handle. A successful tx does **not** mean
   payment. Every Kalyptra flow either credits only the returned
   `transferred`/`moved` handle (deposit, claim funding) or guards with
   `FHE.select(FHE.le(amount, balance), amount, 0)` so a shortfall pays
   exactly zero (withdraw, payroll lines) — never a partial salary.

   Earlier versions of these docs, the contract comments and the test mock
   assumed a partial `min(requested, balance)` transfer. That is wrong for
   the official token. The vault's logic holds either way; the contract
   comments are left unchanged so the source still matches the deployed
   bytecode.
2. **`setOperator` is unlimited.** There is no encrypted allowance;
   an operator can move any amount until its timestamp. Kalyptra prefers
   pre-funding the vault once over standing grants, requests a 10-minute
   operator window for deposit/claim funding, and says so in the UI in
   plain language.
3. **ACL is per-handle and permanent.** Every operation mints a new handle;
   `FHE.allow` / `makePubliclyDecryptable` can never be revoked for that
   handle. The vault re-grants `allowThis` + `allow(owner)` after every
   balance update, grants payroll line handles to employer + employee only,
   and makes exactly one thing publicly decryptable: a proof's result bit.
4. **Encrypted inputs are bound to (contract, user).** A ciphertext made
   for the token cannot be replayed into the vault or by another sender.
   The app encrypts each amount for the exact contract that will call
   `FHE.fromExternal`.
5. **No branching on encrypted values.** There is no `require(ebool)`;
   `FHE.select` is the only branch. Guards above are written accordingly.
6. **Batch size is HCU-bound**, not gas-bound. Payroll is capped at 20
   recipients per run as a conservative start; benchmark on testnet before
   raising. The app rejects larger CSVs with a clear message.
7. **Decryption is async.** Shield/unshield/decrypt involve relayer round
   trips; the UI shows pending states rather than assuming one block.

## Feature design

### Private balance / send (no Kalyptra contract)

Mint USDCMock (public) → `useShield` wraps into cUSDC (entry amount
public) → `useConfidentialBalance` decrypts via an EIP-712 permit only the
holder can use → `useConfidentialTransfer` sends with the amount encrypted
(parties/timing public) → `useUnshield` unwraps in two steps orchestrated
by the SDK (exit amount becomes public at finalize). Privacy lives between
shield and unshield; the UI says so.

### Payroll (pre-funded escrow)

Employer shields, sets a 10-minute operator grant, and deposits an
encrypted amount into their vault balance (credited = actual `moved`).
Then `runPayroll(runId, recipients, encryptedAmounts, inputProofs)` pays
each line from the vault balance with the all-or-nothing guard above.
`runId` is single-use per employer, so the same signed transaction cannot
be replayed. The app derives it from the employer, the list and a pay
period (`app/src/lib/ids.ts`), so a second click on "Pay N people" for the
same list and period is refused, and the app checks `payrollRunUsed` first.
To pay the same list again, the employer changes the period. The employer
can take money back out with `withdraw` ("Take out"), except while a proof
of funds locks the vault. Salary handles are
ACL-granted to employer and that employee, so both can verify the line.
Roster and timing are public; amounts are not. The CSV is parsed in the
browser and never uploaded — there is no employee-PII store to breach.

Alternative considered: operator-pull payroll (contract pulls each salary
from the employer's wallet). Rejected: it needs an unlimited operator grant
over the whole wallet balance for the duration of the run.

### Claim links (escrow + bound redemption)

Creator escrows cUSDC under `claimId = keccak256(secret)` with an expiry.
The secret is generated client-side and travels only in the link
**fragment** (`#/claim?secret=…&key=…`), which browsers never send to a
server. Funding is all-or-nothing: with the official token an underfunded
creation moves 0 and the claim escrows 0 (the contract's partial-refund
branch is defensive and never fires). The creator confirms funding by
revealing their wallet balance and checking it dropped by the amount
before sharing the link.

The secret is visible in calldata/mempool at redemption, so redemption is
bound two ways, either or both:

- `boundTo`: only that address can redeem.
- `ephemeral`: the link carries a one-time private key; redemption must
  present its signature over `(claimId, claimant, chainId, vault)`. A
  front-runner copying the secret cannot produce that signature for their
  own address.

The app always sets the ephemeral key. After expiry the funder reclaims
with `refundClaim`; claims settle exactly once (state marked before
transfer). Claim existence, funder, binding and expiry are public; the
amount is decryptable only by funder, and by the claimant after redemption.

### Proof-of-funds (escrow-owned handle, one bit revealed)

There is no native "prove balance ≥ X" over the wallet balance: the token
owns the balance handle's ACL, a separate contract cannot compute
`FHE.ge(balance, threshold)` on it, and delegated *decryption* is not
delegated *computation* (it would reveal the exact balance to the
delegate). Options ranked: delegated decryption (exact balance, wrong for
a public badge), in-token proof (needs our own wrapper + OZ spike),
user-decrypt-and-sign (self-attested), and the chosen design:

**Escrow proof.** Funds sit in the vault, which owns the balance handle.
`createProof(threshold, lockSeconds)` computes
`ebool ok = FHE.ge(vaultBalance, threshold)`, makes only `ok` publicly
decryptable, and **locks the funds until expiry** so the attestation
cannot be gamed by moving money out a block later. Anyone fetches the
KMS-signed decryption off-chain and calls `revealProof`; the contract
verifies it with `FHE.checkSignatures` before recording yes/no. The app
does the round trip immediately. Threshold, holder and timing are public.
Repeated proofs at different thresholds can binary-search a balance —
verifiers should ask once (see `docs/CONFIDENTIALITY.md`).

### Frontend flow

Sample mode (default) is a labelled local simulation for a two-minute
judge walkthrough — no wallet, no fake tx hashes. Live mode connects an
injected wallet, forces chain 97, and wires: mint → shield → permit +
decrypt → send → vault deposit → payroll CSV → claim create/redeem (link
fragment auto-detected) → proof create/reveal → unshield. If
`VITE_KALYPTRA_VAULT_ADDRESS` is unset, vault panels say the vault is not
deployed yet instead of simulating.

## Threat model and key trust

- **Confidentiality rests on the Zama threshold KMS + coprocessors.**
  No single party holds the FHE secret key, but a threshold collusion (or
  a broken TFHE implementation) breaks amount privacy for everyone. This
  is a committee-key model; Kalyptra states it plainly rather than
  claiming trustlessness. Testnet relayer is shared, free, no API key —
  availability is Zama's, and decryption/shielding stall if it is down.
- **Amount-privacy, not anonymity.** Addresses, timing, payroll roster,
  claim existence/expiry, proof threshold/holder, and shield/unshield
  amounts are public. Graph analysis can still correlate people.
- **Operator grants are the sharpest footgun** (unlimited until expiry).
  Mitigated by 10-minute windows, pre-funding, and explicit UI copy — not
  eliminated. A compromised vault contract during a live operator window
  could drain a wallet; the vault is unaudited testnet code.
- **Claim links are bearer instruments** unless bound. Anyone holding the
  link can redeem (to the bound address, or their own with the ephemeral
  signature). Treat links like cash; expiry + refund bound the loss.
- **ACL grants are forever.** A payroll line handle granted to an employee
  stays decryptable by them; a proof bit stays public. There is no revoke,
  only fresh handles.
- **Front-running / MEV:** claim redemption is signature-bound (above);
  payroll/proof transactions reveal no amounts to reorder for profit.
- **Unaudited, testnet-only.** Mock tokens, no real value. BSC mainnet is
  planned Q1 2027; nothing here should custody mainnet funds without an
  audit and a fresh review of the then-current FHEVM/OZ versions.

## BSC testnet addresses (chain 97)

| Contract | Address |
|---|---|
| USDCMock (underlying, 6 dec) | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` |
| cUSDCMock (ERC-7984 wrapper, 6 dec) | `0xbD875FBC6048461f703691793049Da082CeF9e78` |
| Confidential token registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` |
| KalyptraVault | `0x2f1456db5efacefbd4977c031dd919df8b0e0e27` (deployed 18 Dec 2026; live run in deployments JSON) |
| ACL | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` |
| FHEVMExecutor (coprocessor) | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` |
| InputVerifier | `0xDd378841F0125656b97818d9d371e1027Df4c424` |
| KMSVerifier | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` |
| ProtocolConfig | `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED` |
| Relayer | `https://relayer.testnet.zama.org` (no API key) |

USDCMock/cUSDCMock were verified on-chain via BSC testnet RPC on
17 Dec 2026 (both exist, both 6 decimals). An earlier marketing-site footer
listed a contract address with no code on chain 97; it was not a real
deployment and appears nowhere in this repo. Re-verify all addresses in
`zama-ai/protocol-registry` at deploy time — the stack moves fast.

## End-to-end test plan

Automated (in repo, run in CI):

- `contracts/`: 18 cleartext/mock-FHEVM tests — mock-token transfer
  semantics (the mock moves partial amounts; the official token moves all
  or 0), deposit crediting actual `moved`, operator expiry,
  all-or-nothing withdraw, ACL denial for third parties, payroll happy
  path + underfunded lines pay zero + replay/batch guards, claim
  bound/ephemeral/expiry/refund/underfunded/duplicate, proof exact-threshold
  edge + forged-reveal rejection + lock enforcement.
- `app/`: CSV parser/validation and base-unit conversion unit tests;
  typecheck + production build.

Manual live gate (BSC testnet, real protocol — mock ≠ real). Record tx
hashes and dates in `contracts/deployments/bsc-testnet.json` as each step
passes; do not claim a step works until its hash exists:

1. Deploy `KalyptraVault` against cUSDCMock; verify on BscScan; record
   address + deploy tx; set `VITE_KALYPTRA_VAULT_ADDRESS`.
2. Wallet A: mint USDCMock → shield → grant permit → decrypt balance.
3. A sends cUSDC to wallet B; B decrypts; confirm explorer shows no amount.
4. A funds vault (operator warning shown) → runs payroll CSV to B and C;
   B/C decrypt; replaying the run id reverts.
5. A creates a claim link; B opens it in a fresh browser profile, redeems;
   second redemption reverts; expired claim refunds to A.
6. A creates a proof at/below balance → reveal records YES; proof above
   balance → NO; withdraw during lock reverts.
7. A unshields; public USDC balance increases; exit amount public.
8. Sample mode walkthrough with no wallet (judge path), timed < 2 minutes.
