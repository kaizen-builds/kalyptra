# Strategies: what is mock today, and the mainnet route

Every Kalyptra vault strategy is a **mock** on BNB testnet. Nothing is invested. The APY is a fixed, simulated rate in
each vault's on-chain terms, paid from a reserve the curator funds. This page says what a real strategy would use on
BNB Chain mainnet, and what would stay private and what would not.

## What is real on testnet today

| Part | Status | Where to check |
|---|---|---|
| Vault terms: rate, lock, fees, minimum, allowlist rule, auditor | **LIVE** on chain | `getVault` on the gate, re-read by `node evidence/verify-gate.mjs` |
| Strategy commitment: a hash of the full strategy, weights included | **LIVE** on chain | The app's Strategy tab recomputes it. `app/test/gate-record.test.ts` checks every vault's text hashes to its on-chain commitment |
| Public buckets, such as "Cash buffer" | **MOCK** labels | Shown on each vault, marked "(mock)" |
| Weights inside each bucket | **MOCK**, hidden behind the commitment | Only the curator and auditor hold the text |
| APY | **SIMULATED** | A fixed rate set at `createVault`, 20 Dec 2026. Not a market rate |
| Reserve | **LIVE**, encrypted | Funded with `fundReserve`. Only the curator can decrypt it |
| Venus, Lista DAO, PancakeSwap | **PLANNED**, not connected | Nothing on testnet calls them |

We did not find official, verifiable testnet deployments of Venus, Lista DAO or a PancakeSwap v3 router that work with
Zama's cUSDC, so none are wired in. The app says so on every Strategy tab.

## The mainnet route (planned, not live)

| Vault | Bucket | Route on BNB Chain mainnet |
|---|---|---|
| Hestia | Cash buffer | Venus Core Pool, a stablecoin supply market (vTokens) |
| Hestia | Short-dated government bills | A tokenized treasury fund issued on BNB Chain |
| Ploutos | Trade receivables, senior secured loans | Off-chain credit through a regulated originator. Not a BSC DeFi protocol |
| Ploutos | Cash buffer | Venus Core Pool, a stablecoin supply market |
| Hermes | Hedged spot | slisBNB from Lista DAO liquid staking, with BNB price exposure hedged |
| Hermes | Funding-rate carry | Short perpetuals against the spot leg, with rebalancing swaps on PancakeSwap |

These routes are a design, not a promise. Each would need its own integration, audit and risk limits.

## What stays private on mainnet, and what does not

FHE hides amounts inside Kalyptra. It does not make other protocols private. Venus, Lista DAO and PancakeSwap are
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
the amount. Kalyptra will not call that private.

| Step | Status |
|---|---|
| Encrypted positions, deposits and exits | LIVE on testnet |
| Strategy weights behind an on-chain commitment | LIVE on testnet |
| Aggregate moves into public protocols, amount public | PLANNED, mainnet |
| Swaps between two confidential tokens, amount hidden by FHE | ROADMAP, research only |
