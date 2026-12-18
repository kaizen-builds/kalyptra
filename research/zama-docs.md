# Zama FHE docs research for Kalyptra

Date: 17 Dec 2026. Scope: encrypted USDC balances/payments on BNB Smart Chain
testnet (chain 97) using Zama FHE — private balance/send, payroll, claim links,
yes/no proof-of-funds.

> Naming note: docs have moved. `docs.zama.ai` redirects into
> `docs.zama.org/protocol`. The current default client SDK is
> `@zama-fhe/sdk` (+ `@zama-fhe/react-sdk`); `@zama-fhe/relayer-sdk` is now
> explicitly labelled **legacy** in the official SDK overview. BSC testnet
> went live 15 Dec 2026 (Zama blog), mainnet planned Q1 2027. BSC support
> appears in FHEVM v0.14 release notes (Nov 2026).

## 1. Verified BSC testnet addresses (chain 97)

Source: official docs page "Chains and RPC"
(https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc),
testnet group / `bnb_smart_chain_testnet`, fetched 17 Dec 2026; token/registry
addresses from the official Zama launch post's BscScan links
(https://www.zama.org/post/zama-is-now-multichain-bringing-confidentiality-to-the-bnb-chain-ecosystem).
BscScan itself returned 403 to the fetcher, so token contracts were not
independently read on-explorer in this pass — verify `rate()`, `decimals()`,
`underlying()` on-chain before building on them.

| Contract | Address |
|---|---|
| ACL | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` |
| FHEVMExecutor (coprocessor) | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` |
| InputVerifier | `0xDd378841F0125656b97818d9d371e1027Df4c424` |
| KMSVerifier | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` |
| ProtocolConfig | `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED` |
| Decryption (Gateway verifying contract) | `0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478` |
| InputVerification (Gateway verifying contract) | `0x483b9dE06E4E4C7D35CCf5837A1668487406D955` |
| KMSGeneration | none on BSC (zero address — only the canonical testnet chain, Sepolia, holds it) |
| Confidential token registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` |
| USDCMock (underlying, wrap/unwrap testing) | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` |
| cUSDCMock (ERC-7984 wrapper) | `0xbD875FBC6048461f703691793049Da082CeF9e78` |
| Relayer URL (testnet group) | `https://relayer.testnet.zama.org` — **no API key needed** |
| Chain ID | `97` |

The two mock-token addresses match the ones supplied in the task exactly
(USDCMock case-insensitively). The decryption/input-verification addresses are
shared across the whole testnet group (same values listed for Sepolia and
Polygon Amoy) — they are Gateway-side verifying contracts, not BSC contracts.

Warnings:

- Do **not** copy Sepolia values from older tutorials: Sepolia ACL is
  `0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D`, Sepolia cUSDCMock is
  `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639`, old relayer host was
  `relayer.testnet.zama.cloud`. All wrong for BSC.
- The docs page also lists a `mainnet`/`bnb_smart_chain` (56) stack, but Zama's
  own launch post says BSC mainnet is planned Q1 2027. Treat chain-56 values as
  pre-deployed/unlaunched; Kalyptra targets 97 only.
- `zama-ai/protocol-registry` on GitHub is described as "the public source of
  truth for Zama Protocol on-chain contract addresses across mainnet and
  testnet" — re-check addresses there at build time; this stack is moving fast.

## 2. Stack and package versions (read this before pinning anything)

The stack churned hard in late 2026. Two generations coexist in the wild:

**Current (Dec 2026, BSC-capable):**

- Solidity: `@fhevm/solidity` — must be a version that contains
  `ZamaBscConfig` (BSC support landed with FHEVM v0.14, Nov 2026). Inherit:
  ```solidity
  import { FHE, euint64, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
  import { ZamaBscConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
  contract KalyptraPayroll is ZamaBscConfig { /* ... */ }
  ```
  `ZamaConfig.sol` also has `ZamaEthereumConfig`, `ZamaPolygonConfig`, and
  `ZamaMultiChainConfig` (dispatches on `block.chainid`, also answers on local
  31337 for tests).
- Client: `@zama-fhe/sdk` 3.x (3.9.2 published ~early Dec 2026; 3.9.x changelog
  explicitly adds "BNB Smart Chain testnet on the real protocol") +
  `@zama-fhe/react-sdk` 3.x + `@tanstack/react-query` for React. Node 22+.
  Low-level relayer internals now live in `@fhevm/sdk`, used by
  `@zama-fhe/sdk` internally.
- Hardhat: official template `zama-ai/fhevm-hardhat-template`; current docs
  tutorial is **Hardhat 3** with the FHEVM Hardhat plugin (mock coprocessor
  locally). Foundry alternative: `@fhevm/forge` + `zama-ai/forge-fhevm`
  template, `getFhevmChain("testnet", "bnb_smart_chain_testnet")` for forks.
- ERC-7984 base contracts: `@openzeppelin/confidential-contracts`
  (0.4.0 widely referenced; v0.5.3 seen in repo tags Dec 2026) — `ERC7984`,
  `ERC7984ERC20Wrapper`, extensions incl. `ERC7984ObserverAccess`,
  `ERC7984Freezable`, `ERC7984Restricted`, `ERC7984Rwa`, `ERC7984Votes`,
  `ERC7984Hooked`, `ERC7984Omnibus`.

**Legacy (pre-BSC, still in most tutorials):**

- `@fhevm/solidity@^0.11.1`, `@fhevm/hardhat-plugin@^0.4.2`,
  `@fhevm/mock-utils@0.4.2`, `@zama-fhe/relayer-sdk@0.4.1` (exact pin, peer of
  the plugin), Hardhat **2** (`^2.28.4`), Solidity 0.8.27, `evmVersion: cancun`.
  This pin set was registry-verified May 2026 and does **not** know BSC —
  `ZamaEthereumConfig`/`SepoliaConfig` only. Do not start Kalyptra from these
  pins or from a stale clone of the template; clone the template fresh and
  check its `package.json` contains BSC-aware versions, then pin exact.
- Deprecated outright: `fhevmjs` (→ relayer-sdk), root `fhevm` package / `TFHE`
  namespace (→ `@fhevm/solidity` / `FHE`), `fhevm-contracts` repo (archived,
  → OpenZeppelin confidential contracts), on-chain decryption oracle /
  `Gateway.requestDecryption` (removed in library 0.9 → self-relaying public
  decryption, §6).

## 3. FHEVM model in one paragraph

Host chain (BSC testnet) runs your contracts; FHE operations are **symbolic**
on-chain — `FHE.add(a,b)` calls the FHEVMExecutor, checks ACL, derives a new
`bytes32` handle, emits an event; off-chain coprocessors do the real TFHE
computation. The FHE secret key is threshold-shared across the KMS (MPC nodes);
no single party decrypts. A Gateway chain (Arbitrum rollup, protocol-only)
coordinates decryption/input verification; the relayer is the HTTP front door
the SDK talks to. Encrypted values on-chain are handles, not ciphertexts.
Addresses, token contract and timing are public; only balances/amounts are
encrypted. This is amount-privacy, not anonymity — say so in the UI.

## 4. ERC-7984 confidential token + ERC-20 wrapper

ERC-7984 is still **Draft** (created 3 Jul 2025). Balances/amounts are
`euint64` handles (bytes32 pointers in the EIP text).

Core surface (OpenZeppelin `IERC7984`):

```solidity
function confidentialTotalSupply() external view returns (euint64);
function confidentialBalanceOf(address account) external view returns (euint64); // handle, not a number
function isOperator(address holder, address spender) external view returns (bool);
function setOperator(address operator, uint48 until) external; // time-bounded, UNLIMITED amount
function confidentialTransfer(address to, externalEuint64 encryptedAmount, bytes calldata inputProof) external returns (euint64);
function confidentialTransfer(address to, euint64 amount) external returns (euint64);
function confidentialTransferFrom(address from, address to, externalEuint64 encryptedAmount, bytes calldata inputProof) external returns (euint64);
function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
// + confidentialTransferAndCall variants (receiver hook, data payload)
event ConfidentialTransfer(address indexed from, address indexed to, bytes32 indexed amount); // amount = handle
event OperatorSet(address indexed holder, address indexed operator, uint48 until);
```

Semantics that bite:

- **No revert on insufficient balance.** *(Correction, 18 Dec: this moves
  the full amount or 0, not `min(requested, balance)` — see
  docs/ARCHITECTURE.md.)* Transfer moves
  `min(requested, balance)` via `FHE.select(success, amount, 0)` and returns
  the actual `transferred` euint64 (transient ACL to caller). A transfer from
  an empty balance "succeeds" and moves zero. Any Kalyptra flow that must know
  it paid (payroll, claim) cannot trust tx success — see §8.
- **Operator replaces allowance.** No encrypted approve amount exists;
  `setOperator(op, until)` lets `op` move **any** amount until the timestamp.
  Short expiries only, and prefer pre-funding a Kalyptra contract over asking
  users to operator-approve it against their whole balance.
- The `euint64` overloads require the caller to already be ACL-allowed on that
  amount handle (`FHE.isAllowed(amount, msg.sender)`), which is how contracts
  chain transfers of amounts they computed/stored.

Wrapper (`IERC7984ERC20Wrapper`, cUSDCMock):

```solidity
function wrap(address to, uint256 amount) external returns (euint64); // shield
function unwrap(address from, address to, externalEuint64 encryptedAmount, bytes calldata inputProof) external returns (bytes32 unwrapRequestId); // unshield step 1
function finalizeUnwrap(bytes32 unwrapRequestId, uint64 unwrapAmountCleartext, bytes calldata decryptionProof) external; // step 2, anyone can call
function underlying() external view returns (address);
function rate() external view returns (uint256);
function unwrapAmount(bytes32 unwrapRequestId) external view returns (euint64);
event UnwrapRequested(address indexed receiver, bytes32 indexed unwrapRequestId, euint64 amount);
event UnwrapFinalized(address indexed receiver, bytes32 indexed unwrapRequestId, euint64 encryptedAmount, uint64 cleartextAmount);
```

- **Rate/decimals:** confidential side is capped at **6 decimals** (euint64).
  `rate = 10^(underlyingDecimals − wrapperDecimals)`; wrapped amount =
  `amount / rate`, input rounded **down** to a multiple of `rate` (excess
  refunded on the ERC-1363 `onTransferReceived` path). For USDCMock (6 dec) →
  cUSDCMock (6 dec) the rate is **1:1** (same as the Sepolia mock pair listed
  in registries: 6→6, rate 1). Verify `rate()==1`, `decimals()==6` on BSC
  before relying on it. An 18-decimal underlying would be rate 10^12 — dust
  below 10^12 base units cannot be shielded.
- **Wrap amount is public** (ERC-20 transfer + cleartext in event); **unwrap
  amount becomes public** at finalize (`cleartextAmount`). Privacy exists only
  between shield and unshield. Kalyptra copy must not claim otherwise.
- Unwrap is two-step/async: burn encrypted → `makePubliclyDecryptable` →
  off-chain `publicDecrypt` via relayer → `finalizeUnwrap` with KMS proof.
  The high-level SDK's `unshield()` orchestrates both steps (and can resume
  interrupted unshields in 3.6+).

## 5. Client SDK flow (current, `@zama-fhe/sdk` 3.x)

```ts
import { createConfig } from "@zama-fhe/react-sdk/wagmi"; // or @zama-fhe/sdk/viem | /ethers
import { bscTestnet } from "@zama-fhe/sdk/chains";        // chain 97 preset: addresses + relayerUrl baked in
import { web } from "@zama-fhe/sdk/web";                  // browser relayer transport; node() server-side
import { ZamaProvider } from "@zama-fhe/react-sdk";

const zamaConfig = createConfig({
  chains: [bscTestnet],
  wagmiConfig,                       // wagmi chain must be BSC testnet (97)
  relayers: { [bscTestnet.id]: web() },
  // no auth: shared testnet relayer needs no API key
});
// <ZamaProvider config={zamaConfig}> ... hooks: useShield, useUnshield,
// useConfidentialBalance, useConfidentialTransfer, useGrantPermit, useDecryptValues
```

Non-React equivalent: `new ZamaSDK(createConfig({ chains, publicClient,
walletClient, relayers }))`, then
`sdk.createWrappedToken(cUSDCMock)` → `.shield(amount)`, `.balanceOf(addr)`
(decrypts), `.confidentialTransfer(to, amount)`, `.unshield(amount)`;
`sdk.createToken(addr)` for non-wrapper ERC-7984 (balance/transfer/operators).
Amounts are `bigint` in **base units** (6-dec: 1 USDC = `1_000_000n`).

Legacy relayer-sdk flow (still what Hardhat tests / manual pipelines use, and
the mental model under the hood):

```ts
import { initSDK, createInstance } from "@zama-fhe/relayer-sdk"; // legacy
await initSDK();
const instance = await createInstance({
  aclContractAddress: "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36",
  kmsContractAddress: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB",
  inputVerifierContractAddress: "0xDd378841F0125656b97818d9d371e1027Df4c424",
  verifyingContractAddressDecryption: "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478",
  verifyingContractAddressInputVerification: "0x483b9dE06E4E4C7D35CCf5837A1668487406D955",
  chainId: 97,
  gatewayChainId: /* verify for testnet group; 10901 was the Sepolia-era value */,
  network: "<BSC testnet RPC>",
  relayerUrl: "https://relayer.testnet.zama.org",
});
// encrypt an input bound to (contract, user):
const input = instance.createEncryptedInput(contractAddress, userAddress);
input.add64(amount);
const { handles, inputProof } = await input.encrypt();
await contract.confidentialTransfer(to, handles[0], inputProof);
```

Encrypted inputs are **bound to one target contract and one user** — a
ciphertext+proof made for the token cannot be replayed into the payroll
contract or by another sender. Payroll/claim designs must encrypt per
destination contract.

## 6. Decryption: user, delegated, public

**User decryption (read your own balance)** is re-encryption, not on-chain
decryption: client generates an ephemeral keypair, user signs an EIP-712
permit (`createEIP712(publicKey, [contractAddresses], startTimestamp,
durationDays)`, type `UserDecryptRequestVerification`), relayer/KMS check the
ACL on-chain, return the value re-encrypted to the ephemeral key, SDK decrypts
locally. Preconditions: contract must have `FHE.allow(handle, user)` on the
**current** handle (every op mints a new handle; ACL on yesterday's balance
handle does not carry over). One request capped at ~2048 total ciphertext bits
across handles (secondary-source figure — batch accordingly). In the new SDK
this is hidden behind permits: `useGrantPermit`/`useHasPermit`, cached
decryption, one signature per permit window. In Hardhat tests:
`fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddress, signer)`.

**Delegated decryption:** holder grants a delegate (auditor/verifier) a
time-boxed permit to decrypt their handles — read-only, no spend rights,
expirable/revocable at the permit layer. This is the "selective disclosure"
Zama markets. Note it reveals the **exact** balance to the delegate, not a
yes/no.

**Public decryption (self-relaying, no oracle):** contract calls
`FHE.makePubliclyDecryptable(handle)` (permanent, irreversible for that
handle); anyone fetches cleartext + KMS signatures off-chain
(`instance.publicDecrypt([handle])` / SDK `decryptValues`); a follow-up tx
submits them and the contract verifies with
`FHE.checkSignatures(handles, abi.encode(cleartext), proof)`. Nobody is
obliged to complete the round trip — Kalyptra's own frontend/keeper must.
This is the unwrap-finalize and proof-of-funds-reveal mechanism.

## 7. ACL rules (Solidity)

```solidity
FHE.allow(handle, account);          // persistent, forever, no revoke
FHE.allowThis(handle);               // persistent, this contract
FHE.allowTransient(handle, account); // this transaction only (cross-contract handoff)
FHE.makePubliclyDecryptable(handle); // anyone may decrypt, forever
FHE.isAllowed(handle, account); FHE.isSenderAllowed(handle); FHE.isPubliclyDecryptable(handle);
FHE.fromExternal(externalEuint64, inputProof) returns (euint64); // verify + import user input
FHE.asEuint64(uint64) // trivial encryption of a plaintext (public value!)
```

- Every new handle starts with access only for its creator context; after
  **every** state update do `FHE.allowThis(newVal)` and
  `FHE.allow(newVal, owner)` or the value is bricked/unreadable.
- `allow`/`makePubliclyDecryptable` are permanent disclosures for that handle;
  "revoke" only by moving to a fresh handle and not granting it.
- A contract can only grant access to handles it itself is allowed on.

## 8. Operations, types, limits

- Types: `ebool`, `euint8…euint256`, `eaddress` (+ `external*` input variants),
  all `bytes32` handles underneath. Token amounts: **euint64** (max
  2^64−1 ≈ 1.84×10^19 base units ≈ 18.4 trillion USDC at 6 dec — overflow is
  not a practical concern, but arithmetic **wraps silently**, no revert).
- Ops on euint8–128: `add sub mul min max neg`, `div`/`rem` **plaintext RHS
  only** (no encrypted divisor), bitwise `and or xor not shl shr rotl rotr`,
  comparisons `eq ne ge gt le lt` → `ebool`, `select(ebool, a, b)` (the only
  branching), `randEuint64()` etc. euint256 has no arithmetic/ordered
  comparisons. No `if (ebool)`, no `require(ebool)` — guard with
  `FHE.select(ok, amount, zero)` (silent-failure pattern, as ERC-7984 does).
- Scalar (plaintext operand) ops are much cheaper than ciphertext-ciphertext.
- HCU budget (secondary docs, verify against current HCULimit): ~20M HCU per
  tx, ~5M depth. euint64 non-scalar `add/sub` ≈162k HCU, `mul` ≈596k,
  `select` ≈55k, trivial encrypt/cast ≈32. A confidential transfer internally
  does several ops (compare + select + add + sub + ACL writes), so payroll
  batches will hit HCU/gas long before BSC block gas in theory — measure with
  the mock and chunk batches (start assuming low tens of recipients per tx,
  then benchmark; do not promise a number in the UI).
- FHE txs are heavy and decryption is async (relayer round trips): UX needs
  pending states for shield/unshield/decrypt, not spinners that assume 1 block.

## 9. Constraints mapped to Kalyptra features

**Private balance/send:** straight ERC-7984 + SDK. `shield` (public amount in)
→ `confidentialTransfer` (amount hidden, parties/timing public) →
`balanceOf` via permit decryption → `unshield` (public amount out). Sample
account/demo must still work without wallet funds confusion: USDCMock is
freely mintable test token (faucet/mint path to confirm on BSC deployment).

**Payroll:** two viable shapes.
(a) *Pre-funded payroll contract:* employer shields/transfers cUSDC into the
Kalyptra contract once (public-ish funding event, amount hidden if via
confidentialTransfer), then per-employee payouts are
`confidentialTransfer(employee, storedEuint64Amount)` using the euint64
overload. Salary amounts are encrypted inputs bound to the payroll contract +
employer, stored as handles with `allowThis` (+ `allow(employee)` if employee
should verify their own scheduled amount). No operator grant over the
employer's whole balance — safer story.
(b) *Operator pull:* employer `setOperator(payroll, until)`; contract calls
`confidentialTransferFrom`. Simpler, but operator = unlimited spend until
expiry; if used, expiry in hours, one run, explicit scary copy.
Either way: silent-cap transfers mean payroll must verify actual paid amount —
decrypt the returned `transferred` handle as the contract/employer (allow it
to employer for user-decryption; do **not** makePubliclyDecryptable, that
leaks salary). Batch size bounded by HCU (§8). Employee list + timing are
public on-chain; only amounts hidden — payroll privacy claim must be scoped
to amounts.

**Claim links:** escrow shape — creator funds a claim (confidentialTransfer
into Kalyptra contract, amount handle stored, `allowThis`), link carries a
secret whose hash is on-chain with expiry; claimant redeems →
`confidentialTransfer(claimant, amount)`. Hazards: secret in calldata is
visible in mempool → front-runnable to attacker's address; mitigate by
binding claim to a claimant address at creation, or commit-reveal, or
signature by an ephemeral key in the link over the claimant address (verify
on-chain). Expiry refund path back to creator. Claim amount stays encrypted
end-to-end if never publicly decrypted; recipient can user-decrypt their new
balance. One claim = one stored handle; don't reuse handles across claims.

**Proof-of-funds (yes/no):** the hard one — there is no native "prove
balance ≥ X" primitive, and the token contract owns the balance handle's ACL
(holder + token). Options, honest ranking:
1. *Delegated decryption to verifier* — works today, but reveals exact
   balance to that verifier (not yes/no, not public). Fine for "show my
   accountant", wrong for a public badge.
2. *Custom proof contract computing `ebool ok = FHE.ge(balance, threshold)`,
   then `makePubliclyDecryptable(ok)` + publicDecrypt + checkSignatures* —
   true yes/no, publicly verifiable. Blocker: proof contract needs ACL access
   to the holder's current balance handle, which only the token/holder can
   grant; whether cUSDCMock exposes observer-access (`ERC7984ObserverAccess`)
   or the holder EOA can grant via the ACL contract directly must be verified
   against the deployed wrapper — do not promise this flow until checked.
   Snapshot semantics also apply: proof is about the handle at proof time;
   funds can move a block later. Timestamp + expiry on every proof.
3. *Escrow/lock proof:* holder confidential-transfers ≥ threshold into a
   Kalyptra vault for a lock period; vault (which now owns the amount handle)
   can do the ge+public-decrypt yes/no trustlessly. Strongest semantics
   ("funds locked until T"), extra UX step.
4. *User-decrypt + signed statement* — weakest, self-attested; label as such
   or skip.

**Trust disclosure (judges will ask):** confidentiality rests on threshold
KMS + coprocessors + relayer availability; testnet relayer is shared/free/no
key; BSC mainnet not live until Q1 2027; ERC-7984 is a draft; amounts hidden,
graph public. Gloam-style attacks on committee-key models apply in kind —
state the model plainly rather than overclaiming.

## 10. Sources

- Zama launch post (BSC testnet live 15 Dec 2026, token/registry links):
  https://www.zama.org/post/zama-is-now-multichain-bringing-confidentiality-to-the-bnb-chain-ecosystem
- Official docs, chains/addresses/relayers:
  https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc
- Official SDK overview (legacy relayer-sdk note, packages, shield/transfer/
  unshield): https://docs.zama.org/protocol/sdk
- SDK configuration guide (bscTestnet preset, no testnet API key):
  https://raw.githubusercontent.com/zama-ai/sdk/main/docs/gitbook/src/guides/configuration.md
- SDK 3.x changelog (3.9.x BSC testnet): https://raw.githubusercontent.com/zama-ai/sdk/beta/docs/gitbook/src/changelog/v3.md
- Hardhat tutorial (Hardhat 3): https://docs.zama.org/protocol/solidity-guides/hardhat/tutorial
- ERC-7984 EIP (Draft): https://eips.ethereum.org/EIPS/eip-7984
- OpenZeppelin confidential contracts API (IERC7984 / wrapper):
  https://docs.openzeppelin.com/confidential-contracts/api/interfaces and
  https://docs.openzeppelin.com/confidential-contracts/api/token
- OZ ERC7984 source v0.5.3: https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/v0.5.3/contracts/token/ERC7984/ERC7984.sol
- OZ FHEVM security guide (ACL, public decryption pattern):
  https://www.openzeppelin.com/news/a-developers-guide-to-fhevm-security
- Secondary (version pins May 2026, HCU figures, user-decrypt details —
  cross-check before use): https://skillmd.com/skills/himess/fhevm ,
  https://github.com/0xe1337/fhevm-skill/blob/HEAD/skills/fhevm/SKILL.md ,
  https://funnelslayer.com/skills/s/zama-cremaud/skills/zama-typescript

Open verification items for build phase: on-chain `rate()/decimals()/
underlying()` of cUSDCMock on 97; whether wrapper exposes observer access;
current `@fhevm/solidity` + hardhat-plugin versions in a fresh template clone;
gatewayChainId for legacy relayer config on the testnet group; USDCMock
mint/faucet method on BSC; HCU limits from deployed HCULimit/ProtocolConfig.
