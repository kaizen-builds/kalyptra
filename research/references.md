# Kalyptra — Reference Implementations Research

Date: 17 Dec 2026. Scope: encrypted USDC on BSC testnet (chain 97), Zama FHE,
private balance/send/payroll/claim links/proof-of-funds, React frontend.

> **Timing matters.** Zama Protocol went live on BSC testnet on **15 Dec 2026**
> (mainnet planned Q1 2027), with BSC support in FHEVM **v0.14** (Nov 2026).
> Most tutorials/skills found in search still describe the mid-2026 stack
> (`@fhevm/solidity@0.11.1`, `@fhevm/hardhat-plugin@0.4.2`, Hardhat 2,
> `@zama-fhe/relayer-sdk@0.4.1`, `ZamaEthereumConfig`, Sepolia-only).
> **Do not copy those pins.** They predate BSC. Current stack is below.

## TL;DR recommendation

Build a monorepo from two official bases, do **not** fork a community payroll repo:

1. **Contracts:** `zama-ai/fhevm-hardhat-template` (current main: Hardhat 3,
   Viem, `node:test`, Ignition, `@fhevm/hardhat-plugin-v3`, Node ≥22.23.4).
   Add a `bscTestnet` (97) network entry; contracts inherit
   `ZamaBscConfig` (or `ZamaMultiChainConfig`).
2. **Frontend:** copy provider/hook wiring from `zama-ai/sdk`
   `examples/react-wagmi` using `@zama-fhe/sdk` + `@zama-fhe/react-sdk` 3.9.x
   with the `bscTestnet` chain preset + `web()` relayer. **Not**
   `fhevm-react-template` (deprecated Dec 2026) and **not**
   `@zama-fhe/relayer-sdk` (deprecated, unmaintained from 6 Nov 2026).
3. **Token:** prefer Zama's official BSC-testnet `cUSDCMock` ERC-7984 wrapper
   (reported `0xbD875FBC6048461f703691793049Da082CeF9e78` — **re-verify in
   `zama-ai/protocol-registry` / docs before hardcoding**) + `USDCMock`
   underlying for wrap/unwrap. Kalyptra contracts talk to it via `IERC7984`.
   Only deploy your own `ERC7984ERC20Wrapper` subclass if you need
   proof-of-funds over the *wallet* balance (see §6) or branded cUSDC —
   and only after a compile spike against FHEVM 0.14 (OZ lag risk, §3).
4. **App contracts (custom, small):** `KalyptraPayroll`/`ClaimEscrow` +
   `ProofOfFunds` over escrowed balances, using the sealed-escrow pattern
   (§5): `confidentialTransferFrom` in, check actual `moved` handle with
   `FHE.eq`/`FHE.select`, never branch/revert on encrypted values.

---

## 1. Official Zama repos

### 1.1 `zama-ai/fhevm` — core protocol
- URL: https://github.com/zama-ai/fhevm
- Licence: **BSD-3-Clause-Clear** (free for dev/research/prototyping;
  commercial use of Zama libraries outside the protocol may need a patent
  licence — confirm with Zama before commercial launch; not legal advice).
- Contents: FHEVM host contracts (ACL, FHEVMExecutor/coprocessor interface,
  InputVerifier, KMSVerifier), `@fhevm/solidity` library (`FHE.sol`,
  encrypted types `euint64`/`ebool`/`externalEuint64`, `ZamaConfig.sol`),
  docs/examples incl. OpenZeppelin ERC7984 example
  (`ERC7984Example.sol` + test, placed into the Hardhat template).
- Key Solidity API (0.14 line):
  - `import {FHE, euint64, externalEuint64, ebool} from "@fhevm/solidity/lib/FHE.sol";`
  - `import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";`
    — also `ZamaEthereumConfig`, `ZamaPolygonConfig`,
    `ZamaMultiChainConfig` (picks by `block.chainid`, incl. local 31337;
    unsupported chain reverts `ZamaProtocolUnsupported()`).
  - `FHE.fromExternal(externalEuint64, inputProof)` — import user ciphertext.
    ⚠️ From v0.14 this no longer grants the caller temporary ACL access.
  - `FHE.asEuint64(uint64)` plaintext→encrypted; `FHE.add/sub/mul`,
    comparisons `FHE.ge/gt/le/lt/eq/ne` → `ebool`, `FHE.select(ebool,a,b)`.
    No `FHE.div` on encrypted divisor, no `require(ebool)`, no `FHE.decrypt()`.
  - ACL: `FHE.allowThis(handle)`, `FHE.allow(handle, addr)`,
    `FHE.allowTransient(handle, addr)` (one tx — use before passing a handle
    into the token contract), `FHE.isAllowed(handle, addr)`,
    `FHE.makePubliclyDecryptable(handle)` + off-chain `publicDecrypt` +
    on-chain `FHE.checkSignatures(handles, cleartexts, proof)`.
- BSC: yes — v0.14 adds BSC; `ZamaBscConfig` covers BNB Chain + testnet.

### 1.2 `zama-ai/fhevm-hardhat-template` — **recommended contracts base**
- URL: https://github.com/zama-ai/fhevm-hardhat-template (public template,
  BSD-3-Clause-Clear, commit checked 17 Dec 2026)
- Stack: **Hardhat 3**, Viem, `node:test`, Hardhat Ignition,
  `@fhevm/hardhat-plugin-v3` (0.14.1 latest seen, 10 Dec 2026; depends on
  `@fhevm/host-contracts-cleartext ~0.14.1`), Node ≥22.23.4.
- Structure: `contracts/` (`FHECounter.sol`, inherits `ZamaMultiChainConfig`),
  `test/`, `ignition/modules/`, `tasks/`, `hardhat.config.ts`,
  `package.json`/`package-lock.json`.
- Scripts: `npm run compile`, `npm test`, `npm run chain` (local node),
  `npm run deploy:localhost`, `npm run deploy:sepolia` (Sepolia preconfigured;
  credentials via `npx hardhat keystore set …`).
- Test setup: plugin provides a **cleartext/mock FHEVM stack** on development
  networks only (in-process Hardhat, `hardhat node`, anvil): encryption,
  user/public decryption, diagnostics. Real coprocessor only on live networks.
  Older Hardhat-2 plugin API (`fhevm.createEncryptedInput(addr,user).add64(n).encrypt()`,
  `fhevm.userDecryptEuint(FhevmType.euint64, handle, contract, signer)`,
  `fhevm.isMock` gate) is the pattern to expect in spirit — **read the
  template's actual `test/` + plugin-v3 docs at clone time; API may differ.**
- BSC: add network entry (chain 97, RPC, keystore private key) and deploy via
  Ignition `--network bscTestnet`; contract unchanged if it inherits
  `ZamaMultiChainConfig`/`ZamaBscConfig`.

### 1.3 `zama-ai/sdk` — **recommended frontend base** (`@zama-fhe/sdk` + `@zama-fhe/react-sdk`)
- URL: https://github.com/zama-ai/sdk (BSD-3-Clause-Clear)
- Versions: 3.x line current; `@zama-fhe/sdk@3.9.2` seen on npm (early Dec
  2026). 3.9.x changelog: "BNB Smart Chain testnet on the real protocol",
  FHE key/CRS verification vs KMSGeneration, recoverable unshields.
  Pin sdk + react-sdk to the **same** 3.9.x patch from the lockfile.
- Structure: `packages/sdk/` (core), `packages/react-sdk/` (hooks),
  `examples/` (`react-wagmi`, `react-viem`, `react-ethers`, Node examples),
  `docs/`. Copy `examples/react-wagmi` wiring into Kalyptra's existing React
  app rather than adopting its UI.
- Frontend pattern (React + wagmi):
  ```tsx
  import { WagmiProvider, createConfig, http } from "wagmi";
  import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
  import { ZamaProvider, useConfidentialBalance, useConfidentialTransfer,
           useShield, useMetadata } from "@zama-fhe/react-sdk";
  import { createConfig as createZamaConfig } from "@zama-fhe/react-sdk/wagmi";
  import { web } from "@zama-fhe/sdk/web";
  import { bscTestnet } from "@zama-fhe/sdk/chains"; // chain 97 preset

  const zamaConfig = createZamaConfig({
    chains: [bscTestnet], wagmiConfig,
    relayers: { [bscTestnet.id]: web() },
  });
  // <WagmiProvider><QueryClientProvider><ZamaProvider config={zamaConfig}>
  ```
  - Chain presets from `@zama-fhe/sdk/chains` carry contract addresses +
    relayer URL. Testnet presets (`bscTestnet`, `sepolia`) need **no API key**;
    mainnet relayer does. `web()` = browser WASM relayer (Web Worker
    encryption; CSP needs `worker-src 'self' blob:`), `node()` = server,
    `cleartext()` = local dev only.
  - Token hooks handle encryption, EIP-712 permit signing for user-decrypt,
    ERC-20 approval for shield/wrap, cache invalidation:
    `useConfidentialBalance({address: WRAPPER, account})`,
    `useShield({address: WRAPPER})` (wrap), unshield hook, 
    `useConfidentialTransfer`, `useMetadata(WRAPPER)`.
  - Custom contracts (payroll/claim/proof): `useEncrypt` / `useDecryptValues`
    (encrypt input bound to target contract → `{encryptedValues, inputProof}`
    hex ready for ABI), permit hooks (`useGrantPermit`/`useHasPermit`).
    Ciphertexts are bound to `(contractAddress, user)` — encrypt for the
    contract that will call `FHE.fromExternal`.
  - Non-React: `new ZamaSDK(createConfig({chains, relayers, storage}))`,
    `sdk.createToken(addr)` / `sdk.createWrappedToken(addr)`
    (`shield`/`unshield`/`allowance` on WrappedToken).
- BSC: yes, first-class preset since 3.9.x. This is the only sane frontend path.

### 1.4 Deprecated — do not build on
- `zama-ai/relayer-sdk` (`@zama-fhe/relayer-sdk`, BSD-3-Clause-Clear):
  **deprecated, unmaintained from 6 Nov 2026.** Legacy API
  `createInstance(SepoliaConfig)`, `createEncryptedInput`, `userDecrypt`,
  `publicDecrypt`. Still appears in most tutorials. Migrate to §1.3.
  (Successor low-level layer is `@fhevm/sdk`, used internally by `@zama-fhe/sdk`.)
- `zama-ai/fhevm-react-template`: **deprecated Dec 2026**, points to
  `zama-ai/sdk/examples`. (Was Next.js 15 + Foundry + wagmi/viem/RainbowKit.)
- `fhevmjs`, root `fhevm` package, `fhevm-contracts` (old `TFHE` namespace):
  all deprecated/archived. Any snippet importing them is stale.
- `zama-ai/react-sdk` (old monorepo): archived.

### 1.5 `zama-ai/protocol-registry` + `protocol-apps`
- `protocol-registry`: public source of truth for Zama Protocol contract
  addresses (mainnet + testnet), updated Dec 2026. **Get BSC-testnet
  addresses here** (registry, `cUSDCMock`, `USDCMock`, ACL/coprocessor/KMS),
  never from blog posts.
- `protocol-apps`: official confidential-wrapper contracts
  (`contracts/confidential-wrapper/contracts/ConfidentialWrapper.sol`),
  wrappers registry. Reference for how Zama's own ERC-7984 wrapper does
  ACL/observer/disclosure — read before subclassing OZ wrapper.
- Zama announcement (15 Dec 2026): BSC testnet live, registry + `cUSDCMock`
  (confidential transfers) + `USDCMock` (wrap/unwrap) deployed, SDK preset +
  tutorials for shield/transfer; addresses/timing/token contract remain
  public, balances/amounts encrypted.

### 1.6 Foundry alternative
- `zama-ai/forge-fhevm` / `@fhevm/forge` (0.14.2 seen): `TestFhevm` base
  deploys cleartext host stack (ACL, executor, input/KMS verifiers) in
  `forge test`; solc 0.8.24+, Cancun. Viable if team prefers Foundry, but
  Kalyptra is TS/React — Hardhat 3 template (§1.2) keeps one toolchain.

---

## 2. OpenZeppelin Confidential Contracts (ERC-7984)

- Repo: https://github.com/OpenZeppelin/openzeppelin-confidential-contracts
  — **MIT**, experimental library, audited releases (v0.5 diff audit May 2026).
- Package: `@openzeppelin/confidential-contracts`, latest **0.5.3**
  (10 Aug 2026). Solidity `^0.8.27`. Install: `npm i @openzeppelin/confidential-contracts`.
- ⚠️ **Version-lag risk:** 0.5.3 predates FHEVM v0.14/BSC (its line was built
  against `@fhevm/solidity` 0.11–0.13). It may compile against 0.14, but
  `FHE.fromExternal` ACL semantics changed in 0.14. **Spike first:** add OZ
  0.5.3 to the Hardhat template, compile + run mock tests for wrap/transfer/
  unwrap before committing. If it breaks, use official `cUSDCMock` via
  `IERC7984` interface only (no OZ inheritance) — interface is stable.
- Structure: `contracts/token/ERC7984/` (`ERC7984.sol`,
  `extensions/`, `utils/ERC7984Utils.sol`, `utils/FHESafeMath.sol`),
  `contracts/interfaces/` (`IERC7984.sol`, `IERC7984ERC20Wrapper.sol`),
  `contracts/finance/` (vesting/batcher), `test/`, `audits/`.

### Key contracts/functions
`ERC7984` (abstract, `contracts/token/ERC7984/ERC7984.sol`):
- `constructor(string name_, string symbol_, string contractURI_)`
  (older examples show 2-arg — check installed version).
- Balances: `mapping(address => euint64) _balances`;
  `confidentialBalanceOf(account) → euint64 handle`,
  `confidentialTotalSupply() → euint64`.
- `confidentialTransfer(to, externalEuint64, inputProof) → euint64 transferred`
  and `confidentialTransfer(to, euint64) → euint64` (contract-to-contract;
  caller must `FHE.allowTransient(amount, token)` first).
- `confidentialTransferFrom(from, to, …)` — same two forms.
- **Operator pattern replaces approve/allowance:**
  `setOperator(address operator, uint48 until)`, `isOperator(holder, spender)`.
  ⚠️ No per-amount cap: operator can move *any* amount until expiry.
  Use short windows; prefer funding an escrow once over standing operators.
- Transfers **do not revert on insufficient balance** — they move
  `min(requested, balance)` and return the actual `transferred` handle.
  *(Correction, 18 Dec: the official wrapper moves the full amount or 0;
  see docs/ARCHITECTURE.md.)*
  Every integrator must check it (`FHE.eq(transferred, requested)` +
  `FHE.select`), or payroll/claims silently underpay.
- `requestDiscloseEncryptedAmount(euint64)` / `AmountDisclosed` event —
  deliberate public disclosure path (relevant to proof-of-funds, §6).
- Internal `_update(from,to,amount) → transferred`, `_mint`, `_burn` handle
  ACL re-grants (`allowThis` + `allow` to holder) — don't reimplement.
- Extensions: `ERC7984ERC20Wrapper`, `ERC7984ObserverAccess` (per-account
  auditor/observer), `ERC7984Freezable`, `ERC7984Restricted`,
  `ERC7984Omnibus`, `ERC7984Rwa`, `ERC7984Votes`, `ERC7984Hooked`.

`ERC7984ERC20Wrapper` (`extensions/ERC7984ERC20Wrapper.sol`, abstract):
- `constructor(IERC20 underlying_)`; subclass + inherit `ZamaBscConfig`.
- `wrap(to, uint256 amount) → euint64` — pulls underlying via
  `SafeERC20.safeTransferFrom`, mints confidential at fixed `rate()`
  (6-decimal USDC → rate 1; amounts are `euint64`, max ~1.8e19 base units).
  Fee-on-transfer underlyings unsupported.
- `unwrap(from, to, externalEuint64, inputProof) → bytes32 unwrapRequestId`
  (async: burns confidential, marks amount publicly decryptable) then
  `finalizeUnwrap(requestId, uint64 cleartext, bytes decryptionProof)`
  releases underlying after KMS decryption proof. SDK unshield hook
  automates this two-step + recovery of interrupted unshields.
- `underlying()`, `rate()`, `unwrapAmount(id)`, `onTransferReceived`
  (ERC-1363 wrap-on-transfer).

Finance primitives (payroll-adjacent):
- `finance/VestingWalletConfidential.sol` (+ `…Cliff…`, `…Factory`):
  holds ERC-7984, releases to beneficiary on cleartext schedule;
  releasable math via `FHE.ge`/`FHE.select`, payout via
  `allowTransient` + `confidentialTransfer`. Good pattern reference for
  scheduled payroll; factory = batch-fund many wallets (clones need
  `FHE.setCoprocessor` in initializer — constructors don't run).
- `finance/BatcherConfidential.sol`: aggregates confidential deposits,
  routes via plaintext leg between two wrappers. Not needed for Kalyptra v1.

Minimal own-token (only if §6 requires it):
```solidity
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
contract KalyptraUSDC is ZamaBscConfig, ERC7984ERC20Wrapper {
    constructor(IERC20 usdc) ERC7984("Confidential USDC","cUSDC","<uri>")
        ERC7984ERC20Wrapper(usdc) {}
}
```

---

## 3. Version pins (recommended, verify at clone)

| Layer | Pin | Notes |
|---|---|---|
| Node | `>=22.23.4` | template requirement |
| Contracts base | `zama-ai/fhevm-hardhat-template` @ main, keep its `package-lock.json` | Hardhat 3 + Viem + Ignition |
| `@fhevm/hardhat-plugin-v3` | `0.14.1` (exact, as in template lockfile) | cleartext mock for tests |
| `@fhevm/solidity` | template's 0.14.x (exact from lockfile) | BSC config lives here; don't downgrade to 0.11 |
| Solidity | `0.8.27`, Cancun | OZ + Zama examples |
| `@openzeppelin/confidential-contracts` | `0.5.3` exact — **only after 0.14 compile spike** | MIT; else interface-only |
| `@zama-fhe/sdk` + `@zama-fhe/react-sdk` | same `3.9.x` patch, exact | BSC preset in 3.9; wagmi/viem + `@tanstack/react-query` peers |
| ❌ `@zama-fhe/relayer-sdk`, `fhevmjs`, Hardhat 2 pins | — | deprecated / pre-BSC |

Rule: exact pins + committed lockfiles everywhere; FHE stack breaks across
minor versions (input proofs, ACL semantics). Re-verify every address in
`protocol-registry` at deploy time.

---

## 4. Frontend integration pattern (Kalyptra tabs)

- **Balance:** `useConfidentialBalance({address: cUSDC, account})` →
  cleartext after one EIP-712 permit signature (SDK-managed). Never display
  handle as amount.
- **Shield/unshield (wrap/unwrap):** `useShield` / unshield hook on
  WrappedToken; handles ERC-20 `approve` + `wrap(to,amount)`, and async
  `unwrap`→`finalizeUnwrap`. Show pending-unshield state; SDK recovers
  interrupted unshields.
- **Send:** `useConfidentialTransfer` (encrypts amount for token contract,
  calls `confidentialTransfer(to, externalEuint64, inputProof)`).
  UI must warn: success tx ≠ full amount moved if balance insufficient —
  decrypt returned `transferred` handle / re-read balance to confirm.
- **Payroll:** employer encrypts each salary with `useEncrypt` bound to
  `KalyptraPayroll` contract; one `setOperator(payroll, until)` (short
  window) or pre-fund escrow; contract pulls via `confidentialTransferFrom`.
- **Claim link:** secret generated client-side, only `keccak256(secret)`
  (+ expiry, optional bound recipient) on-chain; link carries secret in URL
  **fragment** (`#…`, never sent to server/logs). Claim page encrypts nothing
  — calls `claim(secret)`; recipient decrypts new balance via balance hook.
- **Proof-of-funds:** see §6; frontend `publicDecrypt` via SDK decrypt hooks,
  verifier checks on-chain `FHE.checkSignatures` result / disclosed event.
- Local dev: `cleartext()` relayer + Hardhat node (31337); BSC testnet:
  `bscTestnet` preset + `web()`, no relayer API key.

---

## 5. Payroll / escrow / claim-link patterns (community references)

No official Zama payroll/claim reference exists. Best pattern sources:

### 5.1 Sealed Escrow (BNB hackathon, MIT) — closest to Kalyptra
- Code: https://github.com/DesignMaster-Solutions/sealed-escrow
  (write-up: dev.to "Sealed Escrow… Zama FHE on BNB Chain", 16 Dec 2026)
- Targets official `cUSDCMock` on chain 97 via `IERC7984`; Hardhat + FHEVM
  mock tests; deploy script checks ACL/coprocessor/KMSVerifier liveness.
- Pattern to copy (not code wholesale — unaudited hackathon code):
  1. Client deposits encrypted total + split via `confidentialTransferFrom`
     (after `setOperator`); contract reads actual `moved` handle,
     `funded = FHE.eq(moved,total) ∧ no-overflow`, zeroes lines with
     `FHE.select(funded, share, 0)`, refunds `leftover = moved-(share+fee)`.
     Insufficient balance ⇒ job worth 0, no revert leaking amount.
  2. Release / claim-after-timeout / refund-after-deadline all use
     `FHE.select`; state/deadlines/addresses public, amounts `euint64`.
  3. ACL: each payee can decrypt only own share; client decrypts total.
- Directly maps to Kalyptra claim escrow + payroll batch funding.

### 5.2 Other payroll references (pattern only, Sepolia/legacy SDK)
- `suhas-sensei/zama-pay` (MIT): `ConfidentialPayrollToken` +
  `ConfidentialPayroll` + `PayrollAccessControl` (HR/CFO roles), ERC-7984,
  legacy `fhevmjs`. Useful role/UX structure; stack is stale.
- Private Payroll demo (Sepolia): `ConfidentialPayroll.fundPayroll` per note,
  backend-generated claim links, `claim(secret)` bound to recipient wallet,
  funds in escrow until claimed. Validates claim-link UX; backend custody of
  secrets is a trust smell — Kalyptra should generate secrets client-side.
- StreamVeil (Sepolia): streaming payroll on OZ ERC-7984, books exact
  `transferred` amount, opt-in auditor. Confirms "book what actually moved".
- HashPay Confidential: encrypted salary + FHE decision (`FHE.ge` etc.),
  disbursement in cUSDT; employee decrypts outcome. Proof-style pattern.

### 5.3 Kalyptra claim-escrow sketch
```solidity
contract KalyptraClaims is ZamaBscConfig {
  IERC7984 token; // official cUSDCMock
  struct Claim { euint64 amount; uint64 expiry; address funder;
                 address boundTo; bool claimed; bool refunded; }
  mapping(bytes32 secretHash => Claim) claims;
  // fund: setOperator(this) by funder first; encrypt amount for THIS contract
  function createClaim(bytes32 secretHash, externalEuint64 enc, bytes calldata proof,
                       uint64 expiry, address boundTo) external {
    euint64 amt = FHE.fromExternal(enc, proof);
    FHE.allowTransient(amt, address(token));
    euint64 moved = token.confidentialTransferFrom(msg.sender, address(this), amt);
    euint64 okAmt = FHE.select(FHE.eq(moved, amt), moved, FHE.asEuint64(0));
    // if underfunded, refund moved back; store okAmt; allowThis + allow(funder)
  }
  function claim(bytes32 secret) external { /* hash lookup, expiry, boundTo,
     mark claimed BEFORE transfer, allowTransient(amount, token),
     token.confidentialTransfer(msg.sender, amount) */ }
  function refund(bytes32 secretHash) external { /* after expiry, funder only */ }
}
```
Notes: bearer-secret = anyone with link can claim unless `boundTo` set
(default bind when recipient known); expiry + refund mandatory; amounts
6-decimal `euint64`; payroll = batch `createClaim`/direct transfers from a
pre-funded escrow balance, each salary its own handle + ACL to employee.

---

## 6. Proof-of-funds (threshold) pattern — key constraint

**ACL constraint:** `confidentialBalanceOf(user)` returns a handle only the
token contract + user may use/decrypt. A separate `ProofOfFunds` contract
**cannot** compute `FHE.ge(balanceHandle, threshold)` — it lacks ACL access,
and users cannot grant compute access from the frontend (delegated
*decryption* ≠ delegated computation). Options:

1. **Escrow proof (recommended v1, works with official cUSDCMock):**
   user deposits into `KalyptraVault`; vault stores per-user `euint64`
   (it has ACL), `proveAtLeast(uint64 threshold)` computes
   `ebool ok = FHE.ge(balance, FHE.asEuint64(threshold))`,
   `FHE.allow(ok, verifier)` for user-decrypt by verifier, or
   `FHE.makePubliclyDecryptable(ok)` → SDK `publicDecrypt` →
   `FHE.checkSignatures(...)` on-chain to record a public yes/no attestation
   with timestamp. Balance stays hidden; only boolean revealed. Withdraw
   anytime via `confidentialTransfer`.
2. **In-token proof (needs own wrapper):** subclass `ERC7984ERC20Wrapper`
   with `proveBalanceAtLeast(threshold)` reading `_balances[msg.sender]`
   internally. Proves wallet balance, but requires deploying/maintaining
   own cUSDC + OZ-0.14 spike + liquidity/branding split from official token.
3. **Off-chain user-decrypt screenshot/signature:** not trustless; don't ship
   as "proof".

Same `ebool` + public-decrypt + `checkSignatures` flow is Zama's documented
self-relaying public-decryption pattern; OZ `requestDiscloseEncryptedAmount`
is the amount-disclosure variant (reveals amount — avoid for threshold proof).

---

## 7. Test setup

- Unit/integration: template's mock/cleartext FHEVM (`npm test`, in-process
  Hardhat). Deploy mock ERC-20 + (own wrapper or mock ERC-7984) + Kalyptra
  contracts; encrypt inputs via plugin helper bound to `(contract,user)`;
  assert via user-decrypt of balance/`transferred` handles (bigint compares).
  Must-cover: underfunded transfer moves partial/zero silently, operator
  expiry, claim double-spend/expiry/refund, proof true/false, ACL denials
  (third party cannot decrypt), unwrap finalize.
- Mock ≠ real: input proofs/coprocessor/KMS are simulated. Final gate:
  deploy to **BSC testnet (97)** against official `cUSDCMock`/`USDCMock`,
  run shield→send→payroll→claim→proof→unshield from the real React app
  with `bscTestnet` preset. Plugin encrypt/decrypt helpers do **not** work
  on live networks — use SDK for live checks.
- Foundry alternative: `@fhevm/forge` `TestFhevm` cleartext host stack.

## 8. BSC testnet support summary

| Piece | BSC testnet (97) |
|---|---|
| Zama Protocol host contracts | ✅ live 15 Dec 2026 |
| `@fhevm/solidity` config | ✅ `ZamaBscConfig` / `ZamaMultiChainConfig` (0.14) |
| Hardhat template | ✅ add network entry; plugin mock is local-only |
| `@zama-fhe/sdk`/`react-sdk` | ✅ `bscTestnet` preset + `web()`, no API key (3.9.x) |
| Official tokens | ✅ registry, `cUSDCMock`, `USDCMock` (verify addresses in registry) |
| OZ confidential contracts | ⚠️ chain-agnostic Solidity, but 0.5.3 predates 0.14 — spike |
| Legacy relayer-sdk / react-template | ❌ deprecated, Sepolia-era |
| BSC mainnet | ❌ planned Q1 2027 — testnet only, say so in UI/README |

## Sources (selected)
- https://github.com/zama-ai/fhevm-hardhat-template
- https://github.com/zama-ai/sdk (+ `examples/react-wagmi`, 3.9.x changelog)
- https://github.com/OpenZeppelin/openzeppelin-confidential-contracts
  (`contracts/token/ERC7984/ERC7984.sol`, `extensions/ERC7984ERC20Wrapper.sol` @ v0.5.3)
- https://docs.openzeppelin.com/confidential-contracts/api/token
- https://www.zama.org/post/zama-is-now-multichain-bringing-confidentiality-to-the-bnb-chain-ecosystem
- https://github.com/zama-ai/fhevm-react-template (deprecation notice)
- https://dev.to/alandebortolo/sealed-escrow-paying-freelancers-in-stablecoin-without-publishing-every-rate-zama-fhe-on-bnb-5he9
- https://github.com/suhas-sensei/zama-pay
