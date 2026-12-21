# KalyptraVault: private payments

`KalyptraVault` is a second contract in this repository: private send, payroll, claim links and proof of funds on
Zama's cUSDC. It is live on BSC testnet and re-checked daily by `node evidence/verify.mjs`. The app shows the vaults;
this contract has no screen in it.

Address: [`0x2f1456db5efacefbd4977c031dd919df8b0e0e27`](https://testnet.bscscan.com/address/0x2f1456db5efacefbd4977c031dd919df8b0e0e27)
([Sourcify](https://sourcify.dev/server/v2/contract/97/0x2f1456db5efacefbd4977c031dd919df8b0e0e27), exact match). Record:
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
   [The full loop](#the-full-loop-18-dec-2026)
2. **Hidden amounts are not on chain.** The script searches each private transaction's calldata, every log topic and
   every log's data for the plaintext amount. 25, 600, 100, 150 and 50 USDC are not there. As a control, the same
   search finds 1,000 USDC in the mint and the shield, 10 USDC in the cash out and the 300 USDC proof threshold,
   which are public by design.
3. **The explorer shows who and when, not how much.**

   | | A public USDC transfer ([mint](https://testnet.bscscan.com/tx/0xf7952f33a0ec56593d9684297aa9256f3f5e6f3e9cd2312bb64e33aa55802dca#eventlog)) | A Kalyptra private send ([send](https://testnet.bscscan.com/tx/0x466d745696aa649f89d497874762178f0173901100a5d388ca4923472299cabd#eventlog)) |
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
   [`0x2f14…0e27`](https://sourcify.dev/server/v2/contract/97/0x2f1456db5efacefbd4977c031dd919df8b0e0e27). A
   local build is byte-identical apart from the token address set at deploy.
7. **Permissions end on their own.** The vault's permission to move the run's cUSDC expired without anyone revoking
   it. The run used the app's 10-minute window, and the script checks both the window and that it has passed.
8. **Static analysis found nothing high, and the rest is triaged.** Slither runs in CI: 0 high-impact findings.
   Each medium finding is explained, and the two worth changing are written up for a reviewed v2.
   [docs/SLITHER.md](SLITHER.md)

## Every Zama feature the payments contract uses

| Zama feature | What Kalyptra does with it | Where |
|---|---|---|
| **Zama Protocol on BSC testnet** (`ZamaBscConfig`) | The vault reads the ACL, executor and KMS verifier addresses for chain 97 from Zama's own config | [`KalyptraVault.sol`](../contracts/contracts/KalyptraVault.sol) |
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

Gas for each step of the 18 Dec live run, read from the receipts. The full loop, from minting to cashing out, took
2 min 3 s of chain time.

<!-- measured:start (written by evidence/verify.mjs --readme; do not edit by hand) -->
| Action | Gas used | Transaction |
|---|---:|---|
| Get test USDC (mint) | 52,575 | [0xf7952f33…](https://testnet.bscscan.com/tx/0xf7952f33a0ec56593d9684297aa9256f3f5e6f3e9cd2312bb64e33aa55802dca) |
| Add: wrap into cUSDC | 374,961 | [0x11acb503…](https://testnet.bscscan.com/tx/0x11acb50365c7f7b3b89126f1c8b3f10a77afca33e6f9eb23eafd7366b24717e0) |
| Private send | 581,914 | [0x466d7456…](https://testnet.bscscan.com/tx/0x466d745696aa649f89d497874762178f0173901100a5d388ca4923472299cabd) |
| Allow the vault for 10 minutes | 51,210 | [0x99156d87…](https://testnet.bscscan.com/tx/0x99156d87c35ad02604abce70ea6a270e68a7f6e4085d064b4df70f185d0b7473) |
| Move into the vault | 690,471 | [0x18e71f37…](https://testnet.bscscan.com/tx/0x18e71f373e67d91a398b691d887aebc4bd73b9e66314154cc94c33393ffd2cc5) |
| Payroll, 2 people | 1,483,230 | [0x9d2dc8ef…](https://testnet.bscscan.com/tx/0x9d2dc8efa3b501d9e374ec8149f6a372cf3bd8b7ce22eb412b24d05d62ea9e17) |
| Create a claim link | 1,091,020 | [0x057cf076…](https://testnet.bscscan.com/tx/0x057cf07662eeeaa9cbb5a3f6265679f3e7f3de4cbfabe4629ea528c254a6429d) |
| Claim a link | 459,133 | [0x58de468d…](https://testnet.bscscan.com/tx/0x58de468dcc1612d07a33c50c558a20c1510e2511fd695b0fa52d2a7e4c60a393) |
| Create a proof | 297,913 | [0x47aaf217…](https://testnet.bscscan.com/tx/0x47aaf2172d7ae86dc1955850cfcb2f7d4d690effc63cac55879c62a2680a1a80) |
| Reveal the proof's answer | 391,345 | [0x467df6a8…](https://testnet.bscscan.com/tx/0x467df6a8b4dd4656f2d9d5345574acde2f152cc669dd2fdd21be59780e5aa653) |
| Cash out (final step) | 415,594 | [0xc7cb7275…](https://testnet.bscscan.com/tx/0xc7cb7275cbf5279b109a7901ac8a5c9acc37b41353f908fcb563bbcedd4e1497) |

On-chain checks by `node evidence/verify.mjs`: **55 passed, 0 failed** (2026-12-18).
<!-- measured:end -->

## The full loop, 18 Dec 2026

Every step ran against the real Zama Protocol, from three fresh test wallets, with
[`app/scripts/live-run.mjs`](../app/scripts/live-run.mjs): Zama's official SDK and the same contract calls as the app's
buttons. The decrypted values were read with each wallet's own permit. The wallets:
employer [`0x830B…16a6`](https://testnet.bscscan.com/address/0x830B33460dFBa6105A1753a5B7B8bD5DF39216a6) (deployed
the vault and paid), employee B [`0xe742…e20E`](https://testnet.bscscan.com/address/0xe742EAbadcC8F343644a1a8253BDE0dad916e20E)
(got the send, a salary and the claim link) and employee C
[`0x5c97…2c3e`](https://testnet.bscscan.com/address/0x5c97F8bAB14276D7a4291212664a0AbaE5842c3e) (got a salary).

| Step | Result | Transaction |
|---|---|---|
| Deploy KalyptraVault | 18,029 bytes, block 149,243,512 | [`0x30aa…0c9e`](https://testnet.bscscan.com/tx/0x30aa31066e417b1c613a0544432982b43084753e784560248c04526532940c9e) |
| Get 1,000 test USDC, approve | public, as designed | [mint](https://testnet.bscscan.com/tx/0xf7952f33a0ec56593d9684297aa9256f3f5e6f3e9cd2312bb64e33aa55802dca) · [approve](https://testnet.bscscan.com/tx/0xc74de8ca7035bc89dd164b6b66b540f21c53598192ca4a20b744ee30787bef2a) |
| Add 1,000 to the private balance | owner decrypted **1,000** | [`0x11ac…17e0`](https://testnet.bscscan.com/tx/0x11acb50365c7f7b3b89126f1c8b3f10a77afca33e6f9eb23eafd7366b24717e0) |
| Private send of 25 | recipient decrypted **25**; not on the explorer | [`0x466d…cabd`](https://testnet.bscscan.com/tx/0x466d745696aa649f89d497874762178f0173901100a5d388ca4923472299cabd) |
| Allow the vault, move 600 in | vault decrypted **600** | [allow](https://testnet.bscscan.com/tx/0x99156d87c35ad02604abce70ea6a270e68a7f6e4085d064b4df70f185d0b7473) · [move in](https://testnet.bscscan.com/tx/0x18e71f373e67d91a398b691d887aebc4bd73b9e66314154cc94c33393ffd2cc5) |
| Payroll: 100 and 150 | employees decrypted **125** (25 + 100) and **150** | [`0x9d2d…9e17`](https://testnet.bscscan.com/tx/0x9d2dc8efa3b501d9e374ec8149f6a372cf3bd8b7ce22eb412b24d05d62ea9e17) |
| Claim link of 50, locked to one wallet and signed | claimed; that wallet decrypted **175** | [create](https://testnet.bscscan.com/tx/0x057cf07662eeeaa9cbb5a3f6265679f3e7f3de4cbfabe4629ea528c254a6429d) · [claim](https://testnet.bscscan.com/tx/0x58de468dcc1612d07a33c50c558a20c1510e2511fd695b0fa52d2a7e4c60a393) |
| Proof: at least 300, over a vault of 350 | **YES** on chain; the balance never shown | [create](https://testnet.bscscan.com/tx/0x47aaf2172d7ae86dc1955850cfcb2f7d4d690effc63cac55879c62a2680a1a80) · [reveal](https://testnet.bscscan.com/tx/0x467df6a8b4dd4656f2d9d5345574acde2f152cc669dd2fdd21be59780e5aa653) |
| Cash out 10 | back to public USDC, amount public | [`0xc7cb…1497`](https://testnet.bscscan.com/tx/0xc7cb7275cbf5279b109a7901ac8a5c9acc37b41353f908fcb563bbcedd4e1497) |

## How payments work

**Private balance and send** use no Kalyptra contract. You add USDC to Zama's cUSDC wrapper (the amount added is
public), decrypt your balance with a permit only your wallet can sign, and send with the amount encrypted. The
official token never reverts on a short balance: it moves the whole amount or nothing. So the app asks you to
reveal your balance before you send.

**KalyptraVault** ([`contracts/contracts/KalyptraVault.sol`](../contracts/contracts/KalyptraVault.sol)) adds the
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
`node evidence/verify.mjs` then checks. To point the app at your vault, set `VITE_KALYPTRA_VAULT_ADDRESS` in
`app/.env`. Behind an HTTPS proxy, add `NODE_USE_ENV_PROXY=1`. Zama's SDK also reads
`ethereum-sepolia-rpc.publicnode.com` to check its keys. No key or secret belongs in this repository
([SECURITY.md](../SECURITY.md)).

The vault tests run against `MockConfidentialToken`, which moves `min(requested, balance)` on a short balance.
The official token moves all or nothing. The vault is correct under both, and aligning the mock is listed for review
([docs/PRODUCTION.md](PRODUCTION.md), R4).
