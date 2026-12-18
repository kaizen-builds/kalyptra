# KALYPTRA

[![track](https://img.shields.io/badge/BNB%20Privacy%20Hackathon-Zama%20track-ffd208)](#for-the-judges)
[![CI](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml/badge.svg)](https://github.com/kaizen-builds/kalyptra/actions/workflows/ci.yml)
[![On-chain proof](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml/badge.svg)](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml)
[![Sourcify](https://img.shields.io/badge/Sourcify-exact%20match-1d4f35)](https://sourcify.dev/server/v2/contract/97/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060)
[![tests](https://img.shields.io/badge/tests-18%20contract%20%C2%B7%2037%20app-1d4f35)](#run-it-yourself)
[![coverage](https://img.shields.io/badge/vault%20line%20coverage-93%25-1d4f35)](docs/SLITHER.md#coverage)
[![Slither](https://img.shields.io/badge/Slither-0%20high-1d4f35)](docs/SLITHER.md)
[![live](https://img.shields.io/badge/live-BNB%20Smart%20Chain%20testnet-10231a)](https://kalyptra-app.vercel.app/app/)

**Pay people in USDC on BNB Chain without publishing how much. Kalyptra encrypts balances and amounts with Zama
FHE, so only the wallets you choose can read the numbers.**

Every USDC payment on BNB Chain writes its amount into a public log. A company that pays its team in stablecoins
publishes every salary, to anyone, for good. Kalyptra keeps the payment and hides the number.

> **What it means for your money.** You pay three people from one wallet. On the explorer anyone can see that you
> paid them and when. Nobody can see how much, and each person can open only their own amount. If your balance
> can't cover someone, they get exactly zero, never part of their pay.

**Proven on chain.** On 17 Dec 2026 the whole loop ran on BSC testnet against the real Zama Protocol: a private
send, a two-person payroll, a claim link and a proof of funds. Then one script searched every one of those
transactions for the amounts. **The hidden amounts are not on chain.** The amounts that are public by design are,
exactly where they should be. [What the evidence shows](#what-the-evidence-shows).

**[App](https://kalyptra-app.vercel.app/app/)** · **[Try it with no wallet](https://kalyptra-app.vercel.app/app/?sample=1)** ·
[Site](https://kalyptra-app.vercel.app) · [Check every number](docs/verify.md) · [Path to production](docs/PRODUCTION.md)

<p align="center">
  <img src="docs/img/app.webp" alt="Kalyptra app: private balance, wallet balance and four actions" width="74%">
  &nbsp;
  <img src="docs/img/app-mobile.webp" alt="Kalyptra app on a phone" width="22%">
</p>

### What Kalyptra does differently

- **It hides amounts, and says plainly what it does not hide.** Addresses, timing, and the amounts you add or cash
  out are public. Every screen and every doc says so. [Who can read what](#who-can-read-what)
- **A short balance pays zero, never a part.** Each salary is compared with the vault balance under encryption.
  Anyone the vault can't cover gets 0, so nobody is ever silently paid half.
- **Claim links can't be stolen from the mempool.** Each link carries a one-time key that signs the claim for the
  claimer's own wallet. Someone who copies the secret from a pending transaction can't redirect the money.
- **A proof of funds reveals one bit, and the answer can't be gamed.** "Do you hold at least X?" is computed on
  encrypted data. Only yes or no is made public, and the money stays locked until the proof expires.
- **There is no backend.** Amounts are encrypted in your browser before they leave it, and the payroll CSV never
  leaves the browser at all.
- **Every on-chain number below is re-checked** by one script, with no keys and nothing to install.

### What the evidence shows

Each finding links to its transaction or to the check that re-reads it.

1. **The full loop works on the real Zama Protocol.** 12 transactions on BSC testnet, from minting test USDC to
   cashing out, all succeeded and did what the record says, read from their own logs.
   [Live on BSC testnet](#live-on-bsc-testnet)
2. **Hidden amounts are not on chain.** The script searches each private transaction's calldata, every log topic and
   every log's data for the plaintext amount. 25, 600, 100, 150 and 50 USDC are not there. As a control, the same
   search finds 1,000 USDC in the mint and the shield, 10 USDC in the cash out and the 300 USDC proof threshold,
   which are public by design.
3. **The explorer shows who and when, not how much.**

   | | A public USDC transfer ([mint](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d#eventlog)) | A Kalyptra private send ([send](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d#eventlog)) |
   |---|---|---|
   | Event | `Transfer(from, to, value)` | `ConfidentialTransfer(from, to, amount)` |
   | From, to | visible | visible |
   | Amount | `1000000000`, which is 1,000 USDC | `0x4c89fc1758da…`, an encrypted handle |

4. **Each person reads only their own amount.** Each wallet decrypted with its own permit during the run: the
   recipient read 25, then 125 after payroll, then 175 after the claim, and the second employee read 150. These
   values are recorded, not re-checkable without those wallets. The permission rules themselves are tested,
   including "a third party cannot decrypt someone else's vault balance".
5. **A proof of funds reveals one bit.** Proof #0, "at least 300 USDC" over a vault holding 350, reads **YES** on
   chain today. The balance was never published, and the vault stored the answer only after checking Zama's KMS
   signatures on it.
6. **The deployed vault is this repository's code.** Sourcify reports an exact match, creation and runtime, for
   [`0x8df6…7060`](https://sourcify.dev/server/v2/contract/97/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060). A
   local build is byte-identical apart from the token address set at deploy.
7. **Permissions end on their own.** The vault's permission to move the run's cUSDC expired without anyone revoking
   it. The app asks for 10 minutes. The scripted run on 17 Dec used about an hour (3,597 s), and the script reports
   that figure.
8. **Static analysis found nothing high, and the rest is triaged.** Slither runs in CI: 0 high-impact findings.
   Each medium finding is explained, and the two worth changing are written up for a reviewed v2.
   [docs/SLITHER.md](docs/SLITHER.md)

### Every Zama feature it uses

| Zama feature | What Kalyptra does with it | Where |
|---|---|---|
| **Zama Protocol on BSC testnet** (`ZamaBscConfig`) | The vault reads the ACL, executor and KMS verifier addresses for chain 97 from Zama's own config | [`KalyptraVault.sol`](contracts/contracts/KalyptraVault.sol) |
| **Encrypted inputs** (`externalEuint64`, `FHE.fromExternal`) | Every amount sent to the vault is encrypted in the browser for that vault and that wallet, then checked on chain. It can't be replayed elsewhere | `deposit`, `withdraw`, `runPayroll`, `createClaim` |
| **Encrypted arithmetic and comparisons** (`FHE.add`, `sub`, `le`, `ge`, `eq`) | Vault balances go up and down while encrypted. Payroll compares each salary with the balance without decrypting either | `runPayroll`, `withdraw`, `createClaim`, `createProof` |
| **Encrypted branching** (`FHE.select`) | The only way to branch on a secret. A short balance pays 0, never a part | `withdraw`, `runPayroll`, `createClaim` |
| **Access control** (`FHE.allow`, `allowThis`, `allowTransient`) | A salary is readable by the employer and that employee only. A vault balance by its owner only. The token gets access for one transaction | `runPayroll`, `claim`, `_setVaultBalance` |
| **Public decryption** (`FHE.makePubliclyDecryptable`, `FHE.checkSignatures`) | Exactly one value is ever made public: a proof's yes or no. The vault stores it only with valid KMS signatures | `createProof`, `revealProof` |
| **ERC-7984 confidential token** (Zama's official cUSDC wrapper) | Encrypted balances and transfers, `confidentialTransferFrom` with a time-limited operator, adding funds and cashing out | the vault and [`Live.tsx`](app/src/components/Live.tsx) |
| **Browser encryption** (`useEncrypt`) | Amounts are encrypted before any transaction is built | `useVaultFunding` in `Live.tsx` |
| **User decryption** (`useGrantPermit`, `useConfidentialBalance`, `useDecryptValues`) | You sign a permit once and your browser decrypts your balance. Nobody else can use that permit | Home, Send, the vault step |
| **Public decryption through the relayer** (`useDecryptPublicValues`) | Fetches a proof's answer and its KMS proof, which the vault then checks | Prove |
| **Add funds and cash out** (`useShield`, `useUnshield`) | Wraps USDC into cUSDC, and back. Cashing out includes Zama's public decryption of the amount | Home |
| **Confidential token registry** | cUSDCMock is the registry's token for USDCMock. The script checks its `underlying()` on chain | [`evidence/verify.mjs`](evidence/verify.mjs) |

### Measured

Gas for each step of the 17 Dec live run, read from the receipts. The full loop, from minting to cashing out, took
4 min 49 s of chain time.

<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->
| Action | Gas used | Transaction |
|---|---:|---|
| Get test USDC (mint) | 52,575 | [0xc40cf265…](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d) |
| Add: wrap into cUSDC | 374,961 | [0x08d6b899…](https://testnet.bscscan.com/tx/0x08d6b8992469f67fb1feebefed1c69bbdab5d5b3eb8346999b640481d0c38597) |
| Private send | 581,914 | [0xbc5c4743…](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d) |
| Allow the vault (time-limited) | 51,210 | [0xb1d3635d…](https://testnet.bscscan.com/tx/0xb1d3635d1a448522ef9df24dd0a71deec7a44d2396139718e90a042d34b55603) |
| Move into the vault | 690,471 | [0xd5decc09…](https://testnet.bscscan.com/tx/0xd5decc09c041d57e1498e76152547a2bd16795c0c4c0575954f3cc2ce5986a80) |
| Payroll, 2 people | 1,483,194 | [0xc7c1cca2…](https://testnet.bscscan.com/tx/0xc7c1cca2ea277f418fa7fe0394c45dd828593fba1fa09dbe98e58f98c29f448b) |
| Create a claim link | 1,091,032 | [0x43557c96…](https://testnet.bscscan.com/tx/0x43557c9639927997753064aa59db91188e3980f6a0c0ec300005c6d983b48729) |
| Claim a link | 459,153 | [0x96ac7ede…](https://testnet.bscscan.com/tx/0x96ac7ede49bc8036b46f52aeb2c15656ed4c29e96053b7e062648cb095e3879e) |
| Create a proof | 297,901 | [0xf0a4a43b…](https://testnet.bscscan.com/tx/0xf0a4a43b96c764a1e8210fd6b4bfd7afe171624aa984ec6d7228ab8f308561cc) |
| Reveal the proof's answer | 391,369 | [0xd21b82b9…](https://testnet.bscscan.com/tx/0xd21b82b9a2f05eb94fce3c333333b2c5d9af0be0267894f1de7c7974ee288547) |
| Cash out (final step) | 415,594 | [0x28fbfd0f…](https://testnet.bscscan.com/tx/0x28fbfd0fc12f71fda6fbef80e817a7e6ed21093f8979a8e4c76a6965f1d47508) |

On-chain checks by `node evidence/verify.mjs`: **55 passed, 0 failed** (2026-12-18).
<!-- measured:end -->

### Check it yourself in 90 seconds

1. Open the app with **[no wallet](https://kalyptra-app.vercel.app/app/?sample=1)**. Sample mode walks the whole loop
   with local numbers, and it is labelled "Sample · nothing on-chain".
2. Open the **[private send](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d#eventlog)**
   on BscScan and read its logs: two addresses and an encrypted handle. Then open the
   **[mint](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d#eventlog)**.
   The amount is right there.
3. Run the checks. You need Node 22, no keys and no installs:

   ```bash
   git clone https://github.com/kaizen-builds/kalyptra && cd kalyptra
   node evidence/verify.mjs
   ```

   It prints each check and ends with `N checks passed, 0 failed`, or prints each `FAIL` and exits 1. What every
   part checks: [docs/verify.md](docs/verify.md).

### For the judges

| Judged on | Where to see it |
|---|---|
| **Use case:** what becomes possible when financial data stays confidential | Payroll without publishing salaries, payments without publishing amounts, claim links for people with no wallet yet, and proof of funds without showing a balance. Each one fails if amounts are public. [How it works](#how-it-works) |
| **Confidentiality design:** what stays encrypted and who can decrypt it | [Who can read what](#who-can-read-what), [docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md) (inference risks, key trust, the token owner's powers), and finding 2: the hidden amounts are not on chain |
| **Functionality:** the full application on BNB Smart Chain testnet | [Live on BSC testnet](#live-on-bsc-testnet): 12 transactions re-checked by `node evidence/verify.mjs`, and daily by the [On-chain proof](https://github.com/kaizen-builds/kalyptra/actions/workflows/onchain.yml) workflow. The [app](https://kalyptra-app.vercel.app/app/) runs every step in Live mode |
| **User experience:** encrypted state made simple | One page per job: Home (two balances, four actions), Send, Payroll, Claim links, Prove. Plain words, with the technical detail behind "How this works". Sample mode needs no wallet |
| **Mainnet readiness:** clean, tested, documented code and a path to production | Source verified on Sourcify, 18 contract and 37 app tests, 93% vault line coverage, Slither in CI ([docs/SLITHER.md](docs/SLITHER.md)), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/PRODUCTION.md](docs/PRODUCTION.md): what is ready, what blocks mainnet, and six changes written up for independent review |

### How it runs

Your browser talks to the contracts directly, with no Kalyptra server in between. Amounts are encrypted in the
browser with Zama's SDK. The contracts compute on them while encrypted. Zama's coprocessors and threshold KMS run
the FHE work off chain, and Zama's relayer carries decryption requests. No single party can decrypt alone.

```
browser (React + wagmi + @zama-fhe/react-sdk)
  │  amounts leave only as encrypted handles
  ▼
BSC testnet:  USDCMock ──add funds──▶ cUSDCMock (ERC-7984, Zama's official wrapper)
                                          ▲
                              KalyptraVault (payroll · claim links · proofs)
  Zama Protocol: ACL · FHEVMExecutor · InputVerifier · KMSVerifier
  off chain: coprocessors + threshold KMS, through relayer.testnet.zama.org
```

### Can't someone work out the amount anyway?

Sometimes, and Kalyptra says where. If you add exactly 1,000 and cash out 999.50 an hour later, those two public
amounts tell a story. Asking for many proofs at different thresholds can narrow a balance down, one bit at a time,
though each proof locks the money for its whole life. Who was paid, and when, is always public. Everything between
adding funds and cashing out stays encrypted.
[All the inference risks, stated](docs/CONFIDENTIALITY.md#inference-and-disclosure-risks-stated-not-hidden).

## Live on BSC testnet

| Contract | Address | What it is |
|---|---|---|
| USDCMock | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | Public test USDC (Zama's, 6 decimals) |
| cUSDCMock | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama's official ERC-7984 wrapper for it ([Sourcify](https://sourcify.dev/server/v2/contract/97/0xbD875FBC6048461f703691793049Da082CeF9e78)) |
| KalyptraVault | [`0x8df6ddfa1e0556f15d52c55e8ecef056597d7060`](https://testnet.bscscan.com/address/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060) | Payroll, claim links and proofs, from this repository ([Sourcify](https://sourcify.dev/server/v2/contract/97/0x8df6ddfa1e0556f15d52c55e8ecef056597d7060), exact match) |

The only source of truth for addresses and hashes is
[`contracts/deployments/bsc-testnet.json`](contracts/deployments/bsc-testnet.json). Trust no other Kalyptra address.

### The full loop, 17 Dec 2026

Every step ran against the real Zama Protocol. The decrypted values were read with each wallet's own permit.

| Step | Result | Transaction |
|---|---|---|
| Deploy KalyptraVault | 18,029 bytes, block 149,024,694 | [`0x955d…5e31`](https://testnet.bscscan.com/tx/0x955d5d958f307766bfa78eea498a44de6de4d443cf217ff091076c14a5235e31) |
| Get 1,000 test USDC, approve | public, as designed | [mint](https://testnet.bscscan.com/tx/0xc40cf2658f9d135d068751d1c245f988a52b8f75f95d4889b8f3bae80e77f27d) · [approve](https://testnet.bscscan.com/tx/0xc9618a5ab47a02183d95752f5df0821f8901ee8c9964095de0162f0b63223788) |
| Add 1,000 to the private balance | owner decrypted **1,000** | [`0x08d6…8597`](https://testnet.bscscan.com/tx/0x08d6b8992469f67fb1feebefed1c69bbdab5d5b3eb8346999b640481d0c38597) |
| Private send of 25 | recipient decrypted **25**; not on the explorer | [`0xbc5c…8e1d`](https://testnet.bscscan.com/tx/0xbc5c4743d4db20572606bcb0223d3b7109d8d135d42c62cab5ca833bf9178e1d) |
| Allow the vault, move 600 in | vault decrypted **600** | [allow](https://testnet.bscscan.com/tx/0xb1d3635d1a448522ef9df24dd0a71deec7a44d2396139718e90a042d34b55603) · [move in](https://testnet.bscscan.com/tx/0xd5decc09c041d57e1498e76152547a2bd16795c0c4c0575954f3cc2ce5986a80) |
| Payroll: 100 and 150 | employees decrypted **125** (25 + 100) and **150** | [`0xc7c1…448b`](https://testnet.bscscan.com/tx/0xc7c1cca2ea277f418fa7fe0394c45dd828593fba1fa09dbe98e58f98c29f448b) |
| Claim link of 50, locked to one wallet and signed | claimed; that wallet decrypted **175** | [create](https://testnet.bscscan.com/tx/0x43557c9639927997753064aa59db91188e3980f6a0c0ec300005c6d983b48729) · [claim](https://testnet.bscscan.com/tx/0x96ac7ede49bc8036b46f52aeb2c15656ed4c29e96053b7e062648cb095e3879e) |
| Proof: at least 300, over a vault of 350 | **YES** on chain; the balance never shown | [create](https://testnet.bscscan.com/tx/0xf0a4a43b96c764a1e8210fd6b4bfd7afe171624aa984ec6d7228ab8f308561cc) · [reveal](https://testnet.bscscan.com/tx/0xd21b82b9a2f05eb94fce3c333333b2c5d9af0be0267894f1de7c7974ee288547) |
| Cash out 10 | back to public USDC, amount public | [`0x28fb…7508`](https://testnet.bscscan.com/tx/0x28fbfd0fc12f71fda6fbef80e817a7e6ed21093f8979a8e4c76a6965f1d47508) |

## Who can read what

| What | Encrypted? | Who can read it |
|---|---|---|
| Your private balance | Yes | Only you |
| What you send, pay or put in a link | Yes | You and the person who gets it, each their own |
| A proof of funds | One bit made public | Everyone, but only yes or no |
| Addresses, times, the payroll list, that a link exists | No | Everyone: amounts are hidden, not who |
| Adding funds and cashing out | No | Everyone: privacy lives between the two |

The full model, with key trust, the token owner's powers and every inference risk:
[docs/CONFIDENTIALITY.md](docs/CONFIDENTIALITY.md).

## How it works

**Private balance and send** use no Kalyptra contract. You add USDC to Zama's cUSDC wrapper (the amount added is
public), decrypt your balance with a permit only your wallet can sign, and send with the amount encrypted. The
official token never reverts on a short balance: it moves the whole amount or nothing. So the app asks you to
reveal your balance before you send.

**KalyptraVault** ([`contracts/contracts/KalyptraVault.sol`](contracts/contracts/KalyptraVault.sol)) adds the
three things a plain token can't do:

- **Payroll.** You move money into your vault balance once. `runPayroll` then pays up to 20 people from it. Each
  salary is encrypted in your browser and paid with `FHE.select(FHE.le(salary, balance), salary, 0)`, so a short
  balance pays 0, never a part. Each salary is readable by you and that person only. Run ids are single-use on
  chain, but the app makes a new one per press, so pressing twice pays twice. Press once.
  ([docs/PRODUCTION.md](docs/PRODUCTION.md), R1)
- **Claim links.** The amount sits in escrow behind a secret that lives after the `#` in the link, which browsers
  never send to a server. A claim must be signed by the link's one-time key for the claimer's own wallet, or come
  from the one wallet the link is locked to. After expiry the sender can take the money back.
- **Proof of funds.** `createProof` computes `vault balance ≥ threshold` on encrypted data and makes only that one
  bit publicly decryptable. Your vault money is locked until the proof expires, so you can't prove and then move it.
  `revealProof` stores the answer only with valid KMS signatures.

Design decisions, FHE constraints and the threat model: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it yourself

Node ≥ 22.23.4, npm ≥ 10.

```bash
node evidence/verify.mjs                 # every on-chain claim above, re-checked (no keys, no install)
node evidence/verify.mjs --readme        # ...and rewrite the Measured table from the receipts

cd app && npm install && npm run dev     # the app; Sample mode needs nothing else
cd app && npm test                       # 37 unit tests: amounts, CSV, receipts, contract errors, script constants

cd contracts && npm install && npm test  # 18 vault tests on the cleartext FHEVM
cd contracts && npm run test:coverage    # coverage (93% of the vault's lines)

bash scripts/build-site.sh               # the whole website as Vercel builds it, into site-dist/
```

Static analysis: [docs/SLITHER.md](docs/SLITHER.md). Deploying your own vault: set the deployer key in the
Hardhat keystore (`npx hardhat keystore set BSC_TESTNET_PRIVATE_KEY`), run `npm run deploy:bsc-testnet` in
`contracts/`, and put the address in `app/.env` as `VITE_KALYPTRA_VAULT_ADDRESS`. No key or secret belongs in this
repository ([SECURITY.md](SECURITY.md)).

The vault tests run against `MockConfidentialToken`, which moves `min(requested, balance)` on a short balance.
The official token moves all or nothing. The vault is correct under both, and aligning the mock is listed for review
([docs/PRODUCTION.md](docs/PRODUCTION.md), R4).

## Limits

Testnet only, unaudited, test tokens with no value. Privacy rests on Zama's threshold KMS and coprocessors, and on
the relayer being up. ERC-7984 is a draft standard, and its operators can move any amount until they expire, so
the app asks for 10 minutes and says so. What stands between Kalyptra and mainnet, and six changes that need an
independent review first: [docs/PRODUCTION.md](docs/PRODUCTION.md).

## Submission

BNB Privacy Hackathon, Zama track. Deadline **15 Jan 2027, 23:59 UTC** on HackQuest.

| Required | Where |
|---|---|
| Codebase | this repository |
| App website | <https://kalyptra-app.vercel.app> |
| Video pitch (3 minutes) | to record; script in [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) |
| X thread or article | to publish; draft in [docs/X_THREAD.md](docs/X_THREAD.md) |

## Repository

| Path | What is there |
|---|---|
| `contracts/` | `KalyptraVault.sol`, its tests (`test/`), the deploy module and the deployment record (`deployments/bsc-testnet.json`) |
| `app/` | The app: React, Vite, wagmi and Zama's React SDK; Sample and Live modes |
| `evidence/` | `verify.mjs`, which re-checks every on-chain claim in this README |
| `landing/` | The site served at `/` |
| `scripts/` | `build-site.sh`: the site at `/`, the app at `/app/` |
| `docs/` | Architecture, confidentiality, path to production, Slither triage, the checks, video script, X thread |
| `research/` | Notes from before the build |
| `.github/` | CI: tests, build and Slither on every push; the on-chain proof on `main` and daily |

## License

MIT, see [LICENSE](LICENSE). Zama's libraries are BSD-3-Clause-Clear.
