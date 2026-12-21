# Strategies: what is mock today, and the mainnet route

One Lattice vault, **Aphrodite**, supplies a real market: Venus's testnet pool for U. In the other three (Hestia, Ploutos,
Hermes) every strategy is a **mock** on BNB testnet. Nothing is invested, and the APY is a fixed, simulated rate in the
vault's on-chain terms, paid from a reserve the curator funds. This page says what a real strategy would use on
BNB Chain mainnet, and what would stay private and what would not.

## What is real on testnet today

| Part | Status | Where to check |
|---|---|---|
| Vault terms: rate, lock, fees, minimum, allowlist rule, auditor | **LIVE** on chain | `getVault` on the gate, re-read by `node evidence/verify-gate.mjs` |
| Strategy commitment: a hash of the full strategy, weights included | **LIVE** on chain | The app's Strategy tab recomputes it. `app/test/gate-record.test.ts` checks every vault's text hashes to its on-chain commitment |
| Public buckets, such as "Cash buffer" | **MOCK** labels | Shown on each vault, marked "(mock)" |
| Weights inside each bucket | **MOCK**, hidden behind the commitment | Only the curator and auditor hold the text |
| APY | **SIMULATED** | A fixed rate set at `createVault`, 21 Dec 2026. Not a market rate |
| Reserve | **LIVE**, encrypted | Funded with `fundReserve`. Only the curator can decrypt it |
| Aphrodite: encrypted deposits batched into Venus's U market | **LIVE** on testnet, test tokens | [venus-vault.json](../contracts/deployments/venus-vault.json), re-read by `verify-gate.mjs` |
| Venus vUSDT market on BSC testnet | **RECORDED** 21 Dec 2026, re-checked **LIVE** | A test wallet supplied 100 plain test USDT and redeemed it in full. Not connected to the gate |
| Lista DAO, PancakeSwap | **PLANNED**, not checked on testnet | Nothing calls them |

## Venus on testnet, checked

Addresses come from Venus's own repository,
[`deployments/bsctestnet_addresses.json`](https://github.com/VenusProtocol/venus-protocol/blob/main/deployments/bsctestnet_addresses.json):
comptroller `0x94d1…b77D`, vUSDT `0xb752…441A`, test USDT `0xA11c…782c`. On 21 Dec 2026,
[`app/scripts/venus-testnet-run.mjs`](../app/scripts/venus-testnet-run.mjs) ran from a test wallet:

| Step | Transaction |
|---|---|
| Get 100 test USDT (`allocateTo`, the testnet token's faucet) | [`0x1b8d…2f9f`](https://testnet.bscscan.com/tx/0x1b8d0937cce2d72efdf1611b4716fcfd494c1bd3cbcc82b61ff74d7989cf2f9f) |
| Approve vUSDT | [`0xd7de…9ef5`](https://testnet.bscscan.com/tx/0xd7dec493493ba9c7c91166a259568cfed425c42f6fcef40aecf0ee5ff4ac9ef5) |
| Supply 100 USDT, receive vUSDT (`mint`) | [`0xf2e4…bbb4`](https://testnet.bscscan.com/tx/0xf2e4de3adb093399b973057537a4fca39028b44509e3b1c6a7c1905e61222bb4) |
| Redeem all vUSDT | [`0xe900…bea5`](https://testnet.bscscan.com/tx/0xe90045ebb7f78fca64b2c831d41622541e97a8330e89e33933201135a30abea5) |

99.999999 USDT came back: the vToken exchange rate rounds down by one base unit. The market's supply rate on testnet
was **0 per block** in vUSDT, and in vUSDC too. The U market does pay, about 2.8% a year on 21 Dec 2026, which is why Aphrodite uses U. `node
evidence/verify-gate.mjs` re-checks the market listing, each receipt and Venus's Mint and Redeem events, with no keys.

What this step alone does not show: Venus takes plaintext tokens, so an encrypted vault has to unwrap an aggregate
amount first, which makes that total public. Aphrodite does exactly that (below). PancakeSwap was not
needed for this check and is not wired in. Cross-chain intents and shielded swaps are out of scope.

## The mainnet route (planned, not live)

| Vault | Bucket | Route on BNB Chain mainnet |
|---|---|---|
| Hestia | Cash buffer | Venus Core Pool, a stablecoin supply market (vTokens) |
| Hestia | Short-dated government bills | A tokenized treasury fund issued on BNB Chain |
| Ploutos | USDT and USDC lending supply | Venus Core Pool and Lista DAO lending, stablecoin supply markets |
| Ploutos | Cash buffer | Held in the vault, not invested |
| Hermes | Hedged spot | slisBNB from Lista DAO liquid staking, with BNB price exposure hedged |
| Hermes | Funding-rate carry | Short perpetuals against the spot leg, with rebalancing swaps on PancakeSwap |

These routes are a design, not a promise. Each would need its own integration, audit and risk limits.

## What stays private on mainnet, and what does not

FHE hides amounts inside Lattice. It does not make other protocols private. Venus, Lista DAO and PancakeSwap are
public contracts that take and return plaintext amounts.

| What | Private? | Why |
|---|---|---|
| Your deposit and your position | Yes | Encrypted end to end in the gate. Readable by you and the vault's named auditor |
| Your share of the vault | Yes | Never decrypted to move funds |
| The vault's total moved into Venus, Lista or PancakeSwap | **No** | Those protocols need the amount in the clear. Anyone can read it on the explorer |
| When the vault moves funds, and to which protocol | **No** | Transactions, token addresses and timing are public |
| The weights, between moves | Yes, until a move | The commitment hides them. Each move shows the amount for that move |

So on mainnet a curator's allocation becomes visible in aggregate whenever funds move. What stays hidden is who owns
how much of it. Batching many depositors into one move is what gives that protection, and a vault with one depositor
gives almost none.

## How Aphrodite links to a real market (live on testnet)

The model is Zama's own [Confidential Vault](https://docs.zama.org/protocol/confidential-vault/understand/architecture),
live on Ethereum. A separate contract, a **batcher**, sits between the encrypted token and the market:

1. Depositors join the open batch with encrypted amounts. The contract adds them up while encrypted.
2. When the batch closes, Zama decrypts **only the total**, with a proof the contract checks.
3. The contract supplies that one total to Venus's U market.
4. Each depositor claims an encrypted share at one public exchange rate. Exits run the same way in reverse.

What it costs in privacy, as Zama's docs say too: the batch total is public, and a batch with one real depositor
reveals that depositor's amount. In a batch of two, each can subtract their own amount and learn the other's. A batch
can close after 2 minutes with two wallets, or after 10 with one. Anyone can close and settle it, and nobody can pause or
upgrade it. If Venus refuses a batch for a day, everyone can take their money back. The two batchers and two wrappers
are in [`contracts/contracts/venus`](../contracts/contracts/venus), with 13 tests. Unaudited.

## Shielded rebalance: roadmap only

Not built. Listed so nobody mistakes it for a feature.

A rebalance or swap counts as shielded here only if **the amount is hidden by FHE** all the way through. That needs a
confidential pool on the Zama protocol, where both sides are ERC-7984 tokens and the swap maths runs on encrypted
amounts. Even then, these stay public:

- the token pair,
- the time of the swap,
- the addresses that call it,
- that a swap happened at all.

A swap through a public AMM such as PancakeSwap is **not** shielded, whatever happens before or after it: the pool sees
the amount. Lattice will not call that private.

| Step | Status |
|---|---|
| Encrypted positions, deposits and exits | LIVE on testnet |
| Strategy weights behind an on-chain commitment | LIVE on testnet |
| Aggregate moves into Venus, total public | LIVE on testnet (Aphrodite) |
| Aggregate moves into Lista and others | PLANNED, mainnet |
| Swaps between two confidential tokens, amount hidden by FHE | ROADMAP, research only |
