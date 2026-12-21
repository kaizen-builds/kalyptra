# Private payments contract

The payments contract is a second contract in this repository: private send, payroll, claim links and proof of funds on
Zama's cUSDC. It is live on BSC testnet and re-checked daily by `node evidence/verify.mjs`. Payments are proof only: the app has no payments
tab, and the vaults are the product.

Address: [`0x2ac578858e69881ed4114cfbb68521295ac91230`](https://testnet.bscscan.com/address/0x2ac578858e69881ed4114cfbb68521295ac91230)
([Sourcify](https://sourcify.dev/server/v2/contract/97/0x2ac578858e69881ed4114cfbb68521295ac91230), exact match). Record:
[`contracts/deployments/bsc-testnet.json`](../contracts/deployments/bsc-testnet.json).

## What the payments contract does

- **It hides amounts, and says plainly what it does not hide.** Addresses, timing, and the amounts you add or cash
  out are public. Every screen and every doc says so. [Who can read what](../README.md#who-can-read-what)
- **A short balance pays zero, never a part.** Each salary is compared with the vault balance under encryption.
  Anyone the vault can't cover gets 0, so nobody is ever silently paid half.
- **Claim links can't be stolen from the mempool.** Each link carries a one-time key that signs the claim for the
  claimer's own wallet. Someone who copies the secret from a pending transaction can't redirect the money.
- **A proof of funds reveals one bit, and the answer can't be gamed.** "Do you hold at least X?" is computed on
  encrypted data. Only yes or no is made public, and the money stays locked until the proof expires.
- **There is no backend.** Amounts are encrypted in your browser before they leave it, and the payroll CSV never
  leaves the browser at all.
- **Every on-chain number below is re-checked** by one script, with no keys and nothing to install.

## What the payments evidence shows

Each finding links to its transaction or to the check that re-reads it.

1. **The full loop works on the real Zama Protocol.** The vault's deploy and 12 transactions on BSC testnet, from
   minting test USDC to cashing out, all succeeded and did what the record says, read from their own logs.
   [The full loop](#the-full-loop-21-dec-2026)
2. **Hidden amounts are not on chain.** The script searches each private transaction's calldata, every log topic and
   every log's data for the plaintext amount. 25, 600, 100, 150 and 50 USDC are not there. As a control, the same
   search finds 1,000 USDC in the mint and the shield, 10 USDC in the cash out and the 300 USDC proof threshold,
   which are public by design.
3. **The explorer shows who and when, not how much.**

   | | A public USDC transfer ([mint](https://testnet.bscscan.com/tx/0xef61b4dd182d18c894a08e46d0c11d9b4b0cbe91021302c6739d0e53e7340b42#eventlog)) | A Lattice private send ([send](https://testnet.bscscan.com/tx/0xd6b2b4fbd54e6a488d53f775132479da94905194156650fefa3cd3536ae6f9f1#eventlog)) |
   |---|---|---|
   | Event | `Transfer(from, to, value)` | `ConfidentialTransfer(from, to, amount)` |
   | From, to | visible | visible |
   | Amount | `1000000000`, which is 1,000 USDC | `0x5a223cfa64b9…`, an encrypted handle |

4. **Each person reads only their own amount.** Each wallet decrypted with its own permit during the run: the
   recipient read 25, then 125 after payroll, then 175 after the claim, and the second employee read 150. These
   values are recorded, not re-checkable without those wallets. The permission rules themselves are tested,
   including "a third party cannot decrypt someone else's vault balance".
5. **A proof of funds reveals one bit.** Proof #0, "at least 300 USDC" over a vault holding 350, reads **YES** on
   chain today. The balance was never published, and the vault stored the answer only after checking Zama's KMS
   signatures on it.
6. **The deployed vault is this repository's code.** Sourcify reports an exact match, creation and runtime, for
   [`0x2ac5…1230`](https://sourcify.dev/server/v2/contract/97/0x2ac578858e69881ed4114cfbb68521295ac91230). A
   local build is byte-identical apart from the token address set at deploy.
7. **Permissions end on their own.** The vault's permission to move the run's cUSDC expired without anyone revoking
   it. The run used the app's 10-minute window, and the script checks both the window and that it has passed.
8. **Static analysis found nothing high, and the rest is triaged.** Slither runs in CI: 0 high-impact findings.
   Each medium finding is explained, and the two worth changing are written up for a reviewed v2.
   [docs/SLITHER.md](SLITHER.md)

## Every Zama feature the payments contract uses

| Zama feature | What Lattice does with it | Where |
|---|---|---|
| **Zama Protocol on BSC testnet** (`ZamaBscConfig`) | The vault reads the ACL, executor and KMS verifier addresses for chain 97 from Zama's own config | [`LatticePayments.sol`](../contracts/contracts/LatticePayments.sol) |
| **Encrypted inputs** (`externalEuint64`, `FHE.fromExternal`) | Every amount sent to the vault is encrypted in the browser for that vault and that wallet, then checked on chain. It can't be replayed elsewhere | `deposit`, `withdraw`, `runPayroll`, `createClaim` |
| **Encrypted arithmetic and comparisons** (`FHE.add`, `sub`, `le`, `ge`, `eq`) | Vault balances go up and down while encrypted. Payroll compares each salary with the balance without decrypting either | `runPayroll`, `withdraw`, `createClaim`, `createProof` |
| **Encrypted branching** (`FHE.select`) | The only way to branch on a secret. A short balance pays 0, never a part | `withdraw`, `runPayroll`, `createClaim` |
| **Access control** (`FHE.allow`, `allowThis`, `allowTransient`) | A salary is readable by the employer and that employee only. A vault balance by its owner only. The token gets access for one transaction | `runPayroll`, `claim`, `_setVaultBalance` |
| **Public decryption** (`FHE.makePubliclyDecryptable`, `FHE.checkSignatures`) | Exactly one value is ever made public: a proof's yes or no. The vault stores it only with valid KMS signatures | `createProof`, `revealProof` |
| **ERC-7984 confidential token** (Zama's official cUSDC wrapper) | Encrypted balances and transfers, `confidentialTransferFrom` with a time-limited operator, adding funds and cashing out | the vault and [`Live.tsx`](../app/src/components/Live.tsx) |
| **Browser encryption** (`useEncrypt`) | Amounts are encrypted before any transaction is built | `useVaultFunding` in `Live.tsx` |
| **User decryption** (`useGrantPermit`, `useConfidentialBalance`, `useDecryptValues`) | You sign a permit once and your browser decrypts your balance. Nobody else can use that permit | Home, Send, the vault step |
| **Public decryption through the relayer** (`useDecryptPublicValues`) | Fetches a proof's answer and its KMS proof, which the vault then checks | Prove |
| **Add funds and cash out** (`useShield`, `useUnshield`) | Wraps USDC into cUSDC, and back. Cashing out includes Zama's public decryption of the amount | Home |
| **Confidential token registry** | cUSDCMock is the registry's token for USDCMock. The script checks its `underlying()` on chain | [`evidence/verify.mjs`](../evidence/verify.mjs) |

## Measured, payments

Gas for each step of the 21 Dec live run, read from the receipts by the On-chain proof workflow.

<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->
| Action | Gas used | Transaction |
|---|---:|---|
| Get test USDC (mint) | 35,475 | [0xef61b4dd…](https://testnet.bscscan.com/tx/0xef61b4dd182d18c894a08e46d0c11d9b4b0cbe91021302c6739d0e53e7340b42) |
| Add: wrap into cUSDC | 354,360 | [0xacc19b9b…](https://testnet.bscscan.com/tx/0xacc19b9bfccdd6835aa672c4e24190fddf85b8674defef36d945e303332f32d5) |
| Private send | 556,516 | [0xd6b2b4fb…](https://testnet.bscscan.com/tx/0xd6b2b4fbd54e6a488d53f775132479da94905194156650fefa3cd3536ae6f9f1) |
| Allow the vault for 10 minutes | 51,210 | [0x1419de7c…](https://testnet.bscscan.com/tx/0x1419de7c02cb96295b9647406d00ae65197096f6d300005866a03d076a01ae93) |
| Move into the vault | 690,471 | [0x1f80caa6…](https://testnet.bscscan.com/tx/0x1f80caa6b718bf68ef002978021fcc4672fc524082f090db29b119be5daae606) |
| Payroll, 2 people | 1,481,230 | [0xc5bc188c…](https://testnet.bscscan.com/tx/0xc5bc188c2570c6cba5cd5b0bb43dd26c7e3e6f16a6ca83d93bb205a827ede3d7) |
| Create a claim link | 1,091,032 | [0x89031d30…](https://testnet.bscscan.com/tx/0x89031d30ea22528cb1d109f8ef84dc03d5d1e77b5ed3cf7c6a08ec860bfaab90) |
| Claim a link | 459,165 | [0xb4354f1f…](https://testnet.bscscan.com/tx/0xb4354f1f2892e5596d340f5c42b81ae4a0d570f9713bb3952d044eb67f80c063) |
| Create a proof | 297,913 | [0xb860fc77…](https://testnet.bscscan.com/tx/0xb860fc77ede1b4d9bff225b947d71ff05a2dafa3992fb8fb453dac5d442cefc2) |
| Reveal the proof's answer | 391,381 | [0xed9f1467…](https://testnet.bscscan.com/tx/0xed9f146756721ed1046c2315823ac4564486e006cefc41043d6789ac95f56629) |
| Cash out (final step) | 398,494 | [0x5ce12284…](https://testnet.bscscan.com/tx/0x5ce122843e9217a06bc85453132d32694779c0594c79257aef3d3f43f4fcb2c6) |

On-chain checks by `node evidence/verify.mjs`: **55 passed, 0 failed** (2026-12-21).
<!-- measured:end -->

## The full loop, 21 Dec 2026

Every step ran against the real Zama Protocol, from three fresh test wallets, with
[`app/scripts/live-run.mjs`](../app/scripts/live-run.mjs): Zama's official SDK and the same contract calls as the app's
buttons. The decrypted values were read with each wallet's own permit. The wallets:
employer [`0xcF5B…EF9A`](https://testnet.bscscan.com/address/0xcF5B17894160Dd4302ade1159dE75A3a3705EF9A) (deployed
the vault and paid), employee B [`0xB654…eE05`](https://testnet.bscscan.com/address/0xB654dE433Cb176293A9c0bFA5D2A7Cb61959eE05)
(got the send, a salary and the claim link) and employee C
[`0xeCc6…3f2E`](https://testnet.bscscan.com/address/0xeCc6e39f32cbCaAAF5B69fee7087a6fe49063f2E) (got a salary).

| Step | Result | Transaction |
|---|---|---|
| Deploy the payments contract | block 149,799,464 | [`0x9cc0…3c6f`](https://testnet.bscscan.com/tx/0x9cc031c846422d4f79707ecac6aa4deeb1397c512ac4c481819f830fb9323c6f) |
| Get 1,000 test USDC, approve | public, as designed | [mint](https://testnet.bscscan.com/tx/0xef61b4dd182d18c894a08e46d0c11d9b4b0cbe91021302c6739d0e53e7340b42) · [approve](https://testnet.bscscan.com/tx/0x169cd88af4aec992f415e4a16b701a3d981cd128fd2e321c5b7e6b5b5808919e) |
| Add 1,000 to the private balance | owner decrypted **6,115** (1,000 added to what it already held) | [`0xacc1…32d5`](https://testnet.bscscan.com/tx/0xacc19b9bfccdd6835aa672c4e24190fddf85b8674defef36d945e303332f32d5) |
| Private send of 25 | sent; the amount is not on the explorer | [`0xd6b2…f9f1`](https://testnet.bscscan.com/tx/0xd6b2b4fbd54e6a488d53f775132479da94905194156650fefa3cd3536ae6f9f1) |
| Allow the vault, move 600 in | vault decrypted **600** | [allow](https://testnet.bscscan.com/tx/0x1419de7c02cb96295b9647406d00ae65197096f6d300005866a03d076a01ae93) · [move in](https://testnet.bscscan.com/tx/0x1f80caa6b718bf68ef002978021fcc4672fc524082f090db29b119be5daae606) |
| Payroll: 100 and 150 | B decrypted **3,124.8** (3,024.8 it already held + 100), C decrypted **150** | [`0xc5bc…e3d7`](https://testnet.bscscan.com/tx/0xc5bc188c2570c6cba5cd5b0bb43dd26c7e3e6f16a6ca83d93bb205a827ede3d7) |
| Claim link of 50, locked to one wallet and signed | claimed; that wallet decrypted **3,174.8** (3,124.8 + 50) | [create](https://testnet.bscscan.com/tx/0x89031d30ea22528cb1d109f8ef84dc03d5d1e77b5ed3cf7c6a08ec860bfaab90) · [claim](https://testnet.bscscan.com/tx/0xb4354f1f2892e5596d340f5c42b81ae4a0d570f9713bb3952d044eb67f80c063) |
| Proof: at least 300, over a vault of 350 | **YES** on chain; the balance never shown | [create](https://testnet.bscscan.com/tx/0xb860fc77ede1b4d9bff225b947d71ff05a2dafa3992fb8fb453dac5d442cefc2) · [reveal](https://testnet.bscscan.com/tx/0xed9f146756721ed1046c2315823ac4564486e006cefc41043d6789ac95f56629) |
| Cash out 10 | back to public USDC, amount public | [`0x5ce1…b2c6`](https://testnet.bscscan.com/tx/0x5ce122843e9217a06bc85453132d32694779c0594c79257aef3d3f43f4fcb2c6) |

## How payments work

**Private balance and send** use no Lattice contract. You add USDC to Zama's cUSDC wrapper (the amount added is
public), decrypt your balance with a permit only your wallet can sign, and send with the amount encrypted. The
official token never reverts on a short balance: it moves the whole amount or nothing. So the app asks you to
reveal your balance before you send.

**LatticePayments** ([`contracts/contracts/LatticePayments.sol`](../contracts/contracts/LatticePayments.sol)) adds the
three things a plain token can't do:

- **Payroll.** You move money into your vault balance once. `runPayroll` then pays up to 20 people from it. Each
  salary is encrypted in your browser and paid with `FHE.select(FHE.le(salary, balance), salary, 0)`, so a short
  balance pays 0, never a part. Each salary is readable by you and that person only. The run id comes from the
  list and its pay period, and the vault accepts each id once, so pressing twice pays once. You can take money
  back out of the vault at any time, unless a proof of funds has it locked.
- **Claim links.** The amount sits in escrow behind a secret that lives after the `#` in the link, which browsers
  never send to a server. A claim must be signed by the link's one-time key for the claimer's own wallet, or come
  from the one wallet the link is locked to. After expiry the sender pastes the link to take the money back.
- **Proof of funds.** `createProof` computes `vault balance ≥ threshold` on encrypted data and makes only that one
  bit publicly decryptable. Your vault money is locked until the proof expires, so you can't prove and then move it.
  `revealProof` stores the answer only with valid KMS signatures.

Design decisions, FHE constraints and the threat model: [docs/ARCHITECTURE.md](ARCHITECTURE.md).

## Do the whole run yourself

[`app/scripts/live-run.mjs`](../app/scripts/live-run.mjs) deploys a fresh vault and runs every step above in about
two minutes. It is how the current vault and record were made.

1. `cd app && npm install`.
2. Make three test wallets and write their keys to a file **outside the repository**:
   `{"employer":{"key":"0x…"},"employeeB":{"key":"0x…"},"employeeC":{"key":"0x…"}}`.
3. Send the employer about 0.01 tBNB. The script passes some to employee B for the claim.
4. Run it. Progress is saved after every step, so a rerun resumes instead of paying twice:

   ```bash
   KEYS_FILE=/path/to/keys.json STATE_FILE=/path/to/state.json node app/scripts/live-run.mjs
   ```

It rewrites `contracts/deployments/bsc-testnet.json` with your vault and transactions, which
`node evidence/verify.mjs` then checks. To point the app at your vault, set `VITE_LATTICE_VAULT_ADDRESS` in
`app/.env`. Behind an HTTPS proxy, add `NODE_USE_ENV_PROXY=1`. Zama's SDK also reads
`ethereum-sepolia-rpc.publicnode.com` to check its keys. No key or secret belongs in this repository
([SECURITY.md](../SECURITY.md)).

The vault tests run against `MockConfidentialToken`, which moves `min(requested, balance)` on a short balance.
The official token moves all or nothing. The vault is correct under both, and aligning the mock is listed for review
([docs/PRODUCTION.md](PRODUCTION.md), R4).

## Production notes for the payments contract

Kept from before Lattice became vaults only. These notes are about `LatticePayments.sol`, not the vaults.

What works today, what stands between Lattice and BNB Chain mainnet, and which changes need an independent
review before anyone makes them. Every "today" line is checked by `node evidence/verify.mjs` or by CI.

### Ready today

| | Evidence |
|---|---|
| The whole loop runs on BSC testnet against the real Zama Protocol: mint, shield, private send, vault, payroll, claim link, proof of funds, cash out | 12 transactions, all re-checked on chain: `node evidence/verify.mjs` |
| Hidden amounts are not on chain | The same script searches every private transaction's calldata and logs for the plaintext amount: none found. Control rows find the public ones (mint, shield, cash out, proof threshold) |
| The deployed vault is this repo's source | [Sourcify exact match](https://sourcify.dev/server/v2/contract/97/0x2ac578858e69881ed4114cfbb68521295ac91230), creation and runtime |
| Contract behaviour | 18 Hardhat tests, 93% line coverage on `LatticePayments.sol` ([SLITHER.md](SLITHER.md#coverage)) |
| Static analysis | Slither in CI, 0 high, every other finding triaged in [SLITHER.md](SLITHER.md) |
| App | 92 unit tests in total, including amount parsing, CSV, payroll run ids, claim links, transaction outcomes, contract error names and proof-script constants; type-checked; built in CI |

### Before mainnet

1. **Zama Protocol on BNB Chain mainnet.** Lattice needs Zama's ACL, executor, KMS and relayer on chain 56.
   The deployment record notes mainnet as planned for Q1 2027. This repo has not confirmed that date.
2. **A real confidential stablecoin.** Testnet uses Zama's `cUSDCMock`. Mainnet needs the official wrapper for a
   real stablecoin from Zama's [token registry](https://github.com/zama-ai/protocol-registry). Its owner can
   upgrade, pause and block users, and can add observers who can decrypt every balance
   ([CONFIDENTIALITY.md](CONFIDENTIALITY.md)). Users must accept that trust, and the app should say so.
3. **An external audit** of `LatticePayments.sol`, after the v2 changes below.
4. **Wallets.** The app connects to browser wallets only. Phones need WalletConnect or a similar connector.
5. **Hosting hardening.** Add a Content Security Policy and other security headers in `vercel.json`. Pin the
   relayer URL per network.
6. **Gas at full size.** A 2-person payroll used 1,481,230 gas (21 Dec run). A 20-person run has not been measured.
   By extrapolation it is roughly 14M gas, well under BSC testnet's 100M block gas limit. Measure it before raising
   or keeping the cap.

### Changes that need independent review (not made)

R2 to R5 touch token accounting, permissions or confidential transfers. Per this project's rules they are written
up here, not implemented. R1 and R6 changed only the app, called functions the vault already had, and were done
on 18 Dec 2026, on the earlier payments contract.

| # | Change | Why | Where |
|---|---|---|---|
| R1 | **Done, 18 Dec.** Payroll run id: one per pay period, not one per click. The id is derived from the employer, the list and a "Pay period" field (`app/src/lib/ids.ts`), so the contract's existing `PayrollRunAlreadyUsed` check stops a second press. The app reads `payrollRunUsed` first and says "Already paid". | Double-pay risk | `app/`, no contract change |
| R2 | **Record a claim before calling the token** (checks, effects, interactions) in `createClaim`. | Slither `reentrancy-no-eth`. Not exploitable with the deployed token, which never calls back on these functions, but that token is upgradeable | v2 `LatticePayments.sol` |
| R3 | **Compare what moved** in `claim` and `refundClaim`, as `runPayroll` and `withdraw` already do. | Slither `unused-return` on `confidentialTransfer` | v2 `LatticePayments.sol` |
| R4 | **Make the test token all-or-nothing**, like the official one. `MockConfidentialToken` moves `min(requested, balance)`, so the "underfunded" tests exercise a behaviour mainnet will not have. | Test fidelity | `contracts/contracts/mocks/MockConfidentialToken.sol`, `contracts/test/` |
| R5 | **Fund the vault without an operator.** ERC-7984 operators can move any amount until they expire. The app asks for 10 minutes, and the 18 Dec run used the same window (`verify.mjs` reports 599 s). The official token's `confidentialTransferAndCall` sends to a receiver hook, so a v2 vault could accept deposits pushed by the user and never need an operator. | Smaller permission | v2 `LatticePayments.sol`, app |
| R6 | **Done, 18 Dec.** Withdraw and refund in the app. The vault card has "Take out" (`withdraw`, disabled while a proof locks the vault), and Claim links has "Take back a link nobody claimed" (`refundClaim`, after expiry, funder only). | Users can always get money back | `app/`, no contract change |

### Out of scope

- Hiding who pays whom. Lattice hides amounts, not addresses ([CONFIDENTIALITY.md](CONFIDENTIALITY.md)).
- A server that sends transactions for visitors without a wallet. That would hold a private key, and Sample mode
  covers the no-wallet walkthrough without one.
