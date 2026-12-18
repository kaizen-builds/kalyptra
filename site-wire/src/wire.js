// Kalyptra live wiring: routes a connected wallet's actions to the real
// contracts on BNB Smart Chain testnet (97) with Zama FHE. The sample
// account keeps using the in-app demo. Loaded on demand by /k6.js.
import {
  createPublicClient,
  createWalletClient,
  custom,
  decodeEventLog,
  encodeAbiParameters,
  fallback,
  http,
  isAddress,
  keccak256,
  concat,
  parseAbi,
  parseAbiParameters,
  toHex,
  zeroAddress,
  getAddress,
} from "viem";
import { bscTestnet as viemBscTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
// The Zama SDK (and its FHE code) is loaded only when a step needs it, so
// balances, links, proofs and Add funds don't wait for it.
let sdkMods;
const loadSdk = () =>
  (sdkMods ||= Promise.all([
    import("@zama-fhe/sdk"),
    import("@zama-fhe/sdk/viem"),
    import("@zama-fhe/sdk/web"),
    import("@zama-fhe/sdk/chains"),
  ]).catch((e) => {
    sdkMods = undefined;
    throw e;
  }));

export const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
export const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
export const VAULT = "0x436Da1D1857A6235C374E41f5F97245fA61aDc76";
const CHAIN_ID = 97;
const ZERO_HANDLE = "0x" + "0".repeat(64);
const DAY = 86400000;

const VAULT_ABI = parseAbi([
  "function vaultBalanceOf(address account) view returns (bytes32)",
  "function lockedUntil(address account) view returns (uint64)",
  "function deposit(bytes32 encryptedAmount, bytes inputProof)",
  "function withdraw(bytes32 encryptedAmount, bytes inputProof)",
  "function runPayroll(bytes32 runId, address[] recipients, bytes32[] encryptedAmounts, bytes[] inputProofs)",
  "function createClaim(bytes32 claimId, address boundTo, address ephemeral, uint64 expiry, bytes32 encryptedAmount, bytes inputProof)",
  "function claim(bytes32 secret, bytes signature)",
  "function refundClaim(bytes32 claimId)",
  "function getClaim(bytes32 claimId) view returns (address funder, address boundTo, address ephemeral, uint64 expiry, bytes32 amount, bool claimed, bool refunded)",
  "function createProof(uint64 threshold, uint64 lockSeconds, address verifier) returns (uint256 proofId)",
  "function getProof(uint256 proofId) view returns (address holder, address verifier, uint64 threshold, uint64 createdAt, uint64 expiresAt, bytes32 result)",
  "event ProofCreated(uint256 indexed proofId, address indexed holder, address indexed verifier, uint64 threshold, uint64 expiresAt)",
  "error VaultLocked(uint64 lockedUntil)",
  "error ClaimNotFound(bytes32 claimId)",
  "error ClaimAlreadySettled(bytes32 claimId)",
  "error ClaimExpired(bytes32 claimId)",
  "error ClaimNotExpired(bytes32 claimId)",
  "error ClaimBoundToOther(address boundTo)",
  "error BadClaimSignature()",
  "error BadVerifier()",
  "error BadProofLock()",
  "error PayrollRunAlreadyUsed(bytes32 runId)",
  "error BatchTooLarge(uint256 size)",
]);
const ERC20_ABI = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function mint(address to, uint256 amount)",
]);
const WRAPPER_ABI = parseAbi(["function wrap(address to, uint256 amount)"]);

// ------------------------------------------------------------ helpers

const toUnits = (n) => BigInt(Math.round(Number(n) * 1e6));
const fromUnits = (u) => Number(u) / 1e6;
const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");
const fmt = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const day = (ms) =>
  new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const STORE_KEY = "kalyptra-live-v1";
function loadStore() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || "");
    if (s && s.accts) return s;
  } catch {}
  return { accts: {}, notes: {}, labels: {} };
}
let store = loadStore();
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(store));
function acct(a) {
  const k = a.toLowerCase();
  return (store.accts[k] ||= { activity: [], links: [], proofs: [] });
}
function record(a, item, tx) {
  const s = acct(a);
  s.activity.unshift({ id: "r" + Date.now() + Math.random().toString(36).slice(2, 6), ts: Date.now(), tx: tx || "", ...item });
  s.activity = s.activity.slice(0, 200);
  save();
  return tx;
}

// A short message for cases the page has no place to show.
function notice(text) {
  try {
    const d = document.createElement("div");
    d.textContent = text;
    d.setAttribute("role", "status");
    d.style.cssText =
      "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(92vw,440px);" +
      "background:#111;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 Inter Tight,system-ui,sans-serif;" +
      "z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,.2)";
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 6000);
  } catch {}
}

function human(e) {
  const m = String((e && (e.shortMessage || e.message)) || e || "");
  const all = m + " " + String(e?.cause?.message || "") + " " + String(e?.details || "");
  const name = e?.data?.errorName || e?.cause?.data?.errorName || "";
  if (/rejected|denied|cancel/i.test(all) && !/execution reverted/i.test(all)) return new Error("You cancelled this in your wallet.");
  if (/insufficient funds|gas required exceeds/i.test(all)) return new Error("This wallet needs a little tBNB on BSC testnet to pay for gas.");
  if (name === "VaultLocked" || /VaultLocked/.test(all)) return new Error("Some of your private money is held for an active proof until it expires. Try again after that, or use a smaller amount.");
  if (name === "ClaimAlreadySettled" || /ClaimAlreadySettled/.test(all)) return new Error("This link has already been used or cancelled.");
  if (name === "ClaimExpired" || /ClaimExpired/.test(all)) return new Error("This link has expired.");
  if (name === "ClaimNotFound" || /ClaimNotFound/.test(all)) return new Error("This link doesn't exist.");
  if (/InsufficientConfidentialBalance|Insufficient confidential/i.test(all)) return new Error("That's more than your private balance.");
  if (/InsufficientERC20Balance|Insufficient ERC-20/i.test(all)) return new Error("You don't have that much USDC in this wallet.");
  if (e instanceof Error && m.length < 160 && !/0x[0-9a-f]{20}/i.test(m)) return e;
  return new Error("The transaction didn't go through. Nothing was moved. " + (m ? "(" + m.slice(0, 140) + ")" : ""));
}

// ------------------------------------------------------------ chain access

const publicClient = createPublicClient({
  chain: viemBscTestnet,
  transport: fallback([http("https://bsc-testnet-rpc.publicnode.com"), http("https://bsc-testnet.bnbchain.org")]),
  // BSC testnet makes a block about every half second; viem's default
  // 4 second polling made every confirmation feel slow.
  pollingInterval: 1000,
});

async function walletProvider() {
  const cfg = window.__kalyptraWagmi;
  try {
    const st = cfg && cfg.state;
    const conn = st && st.connections && st.current && st.connections.get(st.current);
    if (conn && conn.connector && conn.connector.getProvider) {
      const p = await conn.connector.getProvider();
      if (p && p.request) return p;
    }
  } catch {}
  if (window.ethereum && window.ethereum.request) return window.ethereum;
  throw new Error("Connect your wallet first.");
}

async function connectedAccount() {
  try {
    const p = await walletProvider();
    const accs = await p.request({ method: "eth_accounts" });
    return accs && accs[0] ? getAddress(accs[0]) : null;
  } catch {
    return null;
  }
}

async function ensureChain(p) {
  const id = await p.request({ method: "eth_chainId" });
  if (parseInt(id, 16) === CHAIN_ID) return;
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x61" }] });
  } catch (e) {
    if (/rejected|denied|cancel/i.test(String(e?.message || ""))) throw e;
    // Many mobile wallets don't have BSC testnet yet: offer to add it.
    try {
      await p.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0x61",
            chainName: "BNB Smart Chain Testnet",
            nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
            rpcUrls: ["https://bsc-testnet-rpc.publicnode.com", "https://bsc-testnet.bnbchain.org"],
            blockExplorerUrls: ["https://testnet.bscscan.com"],
          },
        ],
      });
    } catch {}
    const now = await p.request({ method: "eth_chainId" }).catch(() => null);
    if (now && parseInt(now, 16) === CHAIN_ID) return;
    throw new Error("Switch your wallet to BNB Smart Chain testnet, then try again.");
  }
}

// Wallet only (no FHE): enough for plain transactions like Add funds.
const wallets = new Map();
async function wctx(a) {
  const address = getAddress(a);
  const p = await walletProvider();
  const accs = await p.request({ method: "eth_accounts" });
  if (!accs || !accs[0] || accs[0].toLowerCase() !== address.toLowerCase())
    throw new Error("Your wallet switched accounts. Reconnect and try again.");
  let c = wallets.get(address);
  if (!c || c.provider !== p) {
    const walletClient = createWalletClient({ account: address, chain: viemBscTestnet, transport: custom(p), pollingInterval: 1000 });
    c = { address, provider: p, walletClient };
    wallets.set(address, c);
  }
  return c;
}

// Wallet plus the Zama SDK, for anything encrypted.
async function ctx(a) {
  const c = await wctx(a);
  if (!c.sdk) {
    const [{ ZamaSDK }, { createConfig }, { web }, { bscTestnet: fheBscTestnet }] = await loadSdk();
    c.sdk = new ZamaSDK(
      createConfig({
        chains: [fheBscTestnet],
        publicClient,
        walletClient: c.walletClient,
        relayers: { [CHAIN_ID]: web({ offloadEncrypt: false }) },
      }),
    );
    c.token = c.sdk.createWrappedToken(CUSDC);
  }
  return c;
}

async function sendTx(c, address, abi, functionName, args) {
  await ensureChain(c.provider);
  const hash = await c.walletClient.writeContract({ address, abi, functionName, args, chain: viemBscTestnet, account: c.address });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error("The transaction failed on chain. Nothing was moved.");
  return hash;
}

async function write(c, fn, args) {
  await ensureChain(c.provider);
  const hash = await c.walletClient.writeContract({
    address: VAULT,
    abi: VAULT_ABI,
    functionName: fn,
    args,
    chain: viemBscTestnet,
    account: c.address,
  });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error("The transaction failed on chain. Nothing was moved.");
  return { hash, receipt: r };
}

async function ensurePermit(c) {
  const contracts = [CUSDC, VAULT];
  if (!(await c.sdk.permits.hasPermit(contracts))) await c.sdk.permits.grantPermit(contracts);
}

async function decrypt(c, items) {
  const live = items.filter((i) => i.encryptedValue && i.encryptedValue !== ZERO_HANDLE);
  if (!live.length) return {};
  await ensurePermit(c);
  return c.sdk.decryption.decryptValues(live);
}

async function handles(a) {
  const [w, v, locked] = await Promise.all([
    publicClient.readContract({
      address: CUSDC,
      abi: parseAbi(["function confidentialBalanceOf(address) view returns (bytes32)"]),
      functionName: "confidentialBalanceOf",
      args: [a],
    }),
    publicClient.readContract({ address: VAULT, abi: VAULT_ABI, functionName: "vaultBalanceOf", args: [a] }),
    publicClient.readContract({ address: VAULT, abi: VAULT_ABI, functionName: "lockedUntil", args: [a] }),
  ]);
  return { w, v, lockedUntil: Number(locked) * 1000 };
}

// Private balance = cUSDC in the wallet + cUSDC held in the vault.
async function balances(c) {
  const h = await handles(c.address);
  const out = await decrypt(c, [
    { encryptedValue: h.w, contractAddress: CUSDC },
    { encryptedValue: h.v, contractAddress: VAULT },
  ]);
  const wallet = h.w === ZERO_HANDLE ? 0n : BigInt(out[h.w] ?? 0n);
  const vault = h.v === ZERO_HANDLE ? 0n : BigInt(out[h.v] ?? 0n);
  return { wallet, vault, lockedUntil: h.lockedUntil };
}

async function encryptFor(c, values) {
  return c.sdk.encrypt({
    values: values.map((value) => ({ value, type: "euint64" })),
    contractAddress: VAULT,
    userAddress: c.address,
  });
}

// Make sure `units` are spendable from the wallet, pulling any shortfall
// back out of the vault when the vault isn't held by a proof.
async function ensureWallet(c, units, step) {
  const b = await balances(c);
  if (b.wallet + b.vault < units) throw new Error("That's more than your private balance.");
  if (b.wallet >= units) return b;
  const need = units - b.wallet;
  if (b.lockedUntil > Date.now())
    throw new Error(
      "Part of your private balance is held for a proof until " + day(b.lockedUntil) + ". You can use up to " + fmt(fromUnits(b.wallet)) + " now.",
    );
  step && step("encrypt");
  const enc = await encryptFor(c, [need]);
  step && step("sign");
  await write(c, "withdraw", [enc.encryptedValues[0], enc.inputProof]);
  return balances(c);
}

async function ensureOperator(c) {
  if (await c.token.isOperator(c.address, VAULT)) return;
  await ensureChain(c.provider);
  // ERC-7984 operators can move any amount until the grant ends, so the
  // grant is kept to 10 minutes.
  await c.token.setOperator(VAULT, Math.floor(Date.now() / 1000) + 600);
}

async function depositToVault(c, units, step) {
  if (units <= 0n) return;
  await ensureOperator(c);
  step && step("encrypt");
  const enc = await encryptFor(c, [units]);
  step && step("sign");
  await write(c, "deposit", [enc.encryptedValues[0], enc.inputProof]);
}

// Claim link code: 32 random bytes, base64url. The claim id is the hash of
// the secret; a separate one-time key, derived from the same bytes, signs
// the claim so someone who copies the secret from the mempool can't redirect it.
const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function fromB64u(s) {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "===".slice((t.length + 3) % 4));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}
function linkKeys(code) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) return null;
  const secret = toHex(fromB64u(code));
  if (secret.length !== 66) return null;
  const claimId = keccak256(secret);
  const ephemeral = privateKeyToAccount(keccak256(concat([secret, "0x01"])));
  return { secret, claimId, ephemeral };
}
export const isRealLink = (code) => linkKeys(code) !== null;
export const isRealProof = (id) => /^k\d+$/.test(String(id));

function linkStatus(cl) {
  if (cl.claimed) return "claimed";
  if (cl.refunded) return "revoked";
  if (Number(cl.expiry) * 1000 < Date.now()) return "expired";
  return "open";
}
async function readClaim(claimId) {
  const r = await publicClient.readContract({ address: VAULT, abi: VAULT_ABI, functionName: "getClaim", args: [claimId] });
  const [funder, boundTo, ephemeral, expiry, amount, claimed, refunded] = r;
  return { funder, boundTo, ephemeral, expiry, amount, claimed, refunded };
}

// ------------------------------------------------------------ the API

export const real = {
  async publicBalance(a) {
    const v = await publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "balanceOf", args: [a] });
    return fromUnits(v);
  },

  async sealedHandle(a) {
    const h = await handles(a);
    return h.w;
  },

  async reveal(a) {
    try {
      const c = await ctx(a);
      const b = await balances(c);
      return fromUnits(b.wallet + b.vault);
    } catch (e) {
      throw human(e);
    }
  },

  async wrap(a, amount, step) {
    if (!(amount > 0)) throw new Error("Enter an amount above zero.");
    try {
      // Making USDC private is a plain wrap: no encryption in the browser.
      const c = await wctx(a);
      await ensureChain(c.provider);
      const units = toUnits(amount);
      const [pub, allowed] = await Promise.all([
        publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "balanceOf", args: [c.address] }),
        publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "allowance", args: [c.address, CUSDC] }),
      ]);
      step("sign");
      if (pub < units) {
        // Testnet only: mint the missing test USDC from the public faucet.
        const hash = await sendTx(c, USDC, ERC20_ABI, "mint", [c.address, units - pub]);
        record(a, { kind: "receive", title: "Test USDC", counterparty: "Testnet faucet", amount: 0, publicNote: fmt(fromUnits(units - pub)) + " test USDC minted · public" }, hash);
      }
      if (allowed < units) await sendTx(c, USDC, ERC20_ABI, "approve", [CUSDC, units]);
      step("confirm");
      const hash = await sendTx(c, CUSDC, WRAPPER_ABI, "wrap", [c.address, units]);
      const tx = record(
        a,
        { kind: "wrap", title: "Made private", counterparty: "USDC → cUSDC", amount, publicNote: fmt(amount) + " USDC wrapped · this step is public" },
        hash,
      );
      step("done");
      return tx;
    } catch (e) {
      throw human(e);
    }
  },

  async unwrap(a, amount, step) {
    if (!(amount > 0)) throw new Error("Enter an amount above zero.");
    try {
      const c = await ctx(a);
      const units = toUnits(amount);
      await ensureWallet(c, units, step);
      await ensureChain(c.provider);
      step("encrypt");
      const res = await c.token.unshield(units, {
        onUnwrapSubmitted: () => step("sign"),
        onFinalizing: () => step("confirm"),
      });
      const tx = record(
        a,
        { kind: "unwrap", title: "Cashed out", counterparty: "cUSDC → USDC", amount: -amount, publicNote: "USDC released to your wallet · this step is public" },
        res.txHash,
      );
      step("done");
      return tx;
    } catch (e) {
      throw human(e);
    }
  },

  async send(a, to, amount, step) {
    if (!(amount > 0)) throw new Error("Enter an amount above zero.");
    if (!isAddress(to)) throw new Error("That doesn't look like a wallet address.");
    try {
      const c = await ctx(a);
      const units = toUnits(amount);
      await ensureWallet(c, units, step);
      await ensureChain(c.provider);
      step("encrypt");
      const res = await c.token.confidentialTransfer(getAddress(to), units, {
        onEncryptComplete: () => step("sign"),
        onTransferSubmitted: () => step("confirm"),
      });
      const tx = record(
        a,
        { kind: "send", title: "Sent", counterparty: short(to), amount: -amount, publicNote: "Confidential transfer · amount encrypted" },
        res.txHash,
      );
      step("done");
      return tx;
    } catch (e) {
      throw human(e);
    }
  },

  async createLink(a, amount, note, days, step) {
    if (!(amount > 0)) throw new Error("Enter an amount above zero.");
    try {
      const c = await ctx(a);
      const units = toUnits(amount);
      await ensureWallet(c, units, step);
      await ensureOperator(c);
      const code = b64u(crypto.getRandomValues(new Uint8Array(32)));
      const k = linkKeys(code);
      const expiresAt = Date.now() + Number(days) * DAY;
      step("encrypt");
      const enc = await encryptFor(c, [units]);
      step("sign");
      const { hash } = await write(c, "createClaim", [
        k.claimId,
        zeroAddress,
        k.ephemeral.address,
        BigInt(Math.floor(expiresAt / 1000)),
        enc.encryptedValues[0],
        enc.inputProof,
      ]);
      step("confirm");
      const link = { code, amount, note: String(note || "").trim(), createdAt: Date.now(), expiresAt, status: "open", tx: hash };
      acct(a).links.unshift(link);
      store.notes[k.claimId] = link.note;
      record(a, { kind: "link", title: "Claim link", counterparty: link.note || "No note", amount: -amount, publicNote: "Funds moved into a link escrow · amount encrypted" }, hash);
      step("done");
      return link;
    } catch (e) {
      throw human(e);
    }
  },

  async links(a) {
    const list = acct(a).links;
    await Promise.all(
      list.map(async (l) => {
        if (l.status !== "open" && l.status !== "expired") return;
        try {
          l.status = linkStatus(await readClaim(linkKeys(l.code).claimId));
        } catch {}
      }),
    );
    save();
    return [...list];
  },

  async revokeLink(a, code) {
    const k = linkKeys(code);
    const l = acct(a).links.find((x) => x.code === code);
    try {
      const cl = await readClaim(k.claimId);
      if (Number(cl.expiry) * 1000 >= Date.now()) {
        const msg = "You can take this money back after the link expires on " + day(Number(cl.expiry) * 1000) + ". Until then, whoever has the link can claim it.";
        notice(msg);
        throw new Error(msg);
      }
      const c = await wctx(a);
      const { hash } = await write(c, "refundClaim", [k.claimId]);
      if (l) l.status = "revoked";
      record(a, { kind: "receive", title: "Link refunded", counterparty: (l && l.note) || "Claim link", amount: l ? l.amount : 0, publicNote: "Unclaimed link money returned · amount encrypted" }, hash);
    } catch (e) {
      const h = human(e);
      if (!/after the link expires/.test(h.message)) notice(h.message);
      throw h;
    }
  },

  async peekLink(code) {
    const k = linkKeys(code);
    if (!k) return null;
    const cl = await readClaim(k.claimId);
    if (cl.funder === zeroAddress) return null;
    return { status: linkStatus(cl), note: store.notes[k.claimId] || "", from: cl.funder, expiresAt: Number(cl.expiry) * 1000 };
  },

  async claimLink(a, code, step) {
    const k = linkKeys(code);
    if (!k) throw new Error("This link doesn't exist.");
    try {
      const c = await wctx(a);
      const cl = await readClaim(k.claimId);
      if (cl.funder === zeroAddress) throw new Error("This link doesn't exist.");
      const st = linkStatus(cl);
      if (st !== "open") throw new Error(st === "expired" ? "This link has expired." : "This link has already been used or cancelled.");
      step("encrypt");
      const digest = keccak256(
        encodeAbiParameters(parseAbiParameters("bytes32, address, uint256, address"), [k.claimId, c.address, BigInt(CHAIN_ID), VAULT]),
      );
      const signature = await k.ephemeral.signMessage({ message: { raw: digest } });
      step("sign");
      const { hash } = await write(c, "claim", [k.secret, signature]);
      step("confirm");
      const tx = record(
        a,
        { kind: "claim", title: "Claimed a link", counterparty: store.notes[k.claimId] || "Claim link", amount: 0, publicNote: "Link claimed · amount encrypted" },
        hash,
      );
      step("done");
      return tx;
    } catch (e) {
      throw human(e);
    }
  },

  async runPayroll(a, rows, onRow) {
    const ready = rows.map((r, i) => ({ r, i })).filter((x) => x.r.status === "ready");
    if (!ready.length) return;
    if (ready.length > 20) throw new Error("Pay up to 20 people per run. Split the file and run it twice.");
    try {
      const c = await ctx(a);
      const amounts = ready.map((x) => toUnits(x.r.amount));
      const total = amounts.reduce((s, v) => s + v, 0n);
      const b = await balances(c);
      if (b.wallet + b.vault < total) throw new Error("That's more than your private balance.");
      if (b.lockedUntil > Date.now())
        throw new Error("Payroll is paused while a proof holds your money, until " + day(b.lockedUntil) + ".");
      ready.forEach((x) => onRow(x.i, { ...x.r, status: "paying" }));
      if (b.vault < total) await depositToVault(c, total - b.vault);
      const enc = await encryptFor(c, amounts);
      const runId = keccak256(toHex(JSON.stringify(ready.map((x) => [x.r.address, String(x.r.amount)])) + ":" + Date.now()));
      const { hash } = await write(c, "runPayroll", [
        runId,
        ready.map((x) => getAddress(x.r.address)),
        enc.encryptedValues,
        ready.map(() => enc.inputProof),
      ]);
      ready.forEach((x) => onRow(x.i, { ...x.r, status: "paid", tx: hash }));
      record(
        a,
        { kind: "payroll", title: "Payroll", counterparty: ready.length + " people", amount: -fromUnits(total), publicNote: "Confidential transfers · amounts encrypted" },
        hash,
      );
    } catch (e) {
      ready.forEach((x) => onRow(x.i, { ...x.r }));
      throw human(e);
    }
  },

  async createProof(a, threshold, reader, readerLabel, days, step) {
    if (!(threshold > 0)) throw new Error("Pick an amount to prove.");
    if (!isAddress(reader)) throw new Error("Add the wallet address of the person who will read it.");
    if (reader.toLowerCase() === a.toLowerCase()) throw new Error("Pick someone other than yourself to read it.");
    const lockSeconds = Math.round(Number(days) * 86400);
    if (lockSeconds > 30 * 86400) throw new Error("A proof can last up to 30 days. Pick a shorter time.");
    if (lockSeconds < 60) throw new Error("Pick how long the proof should last.");
    try {
      const c = await ctx(a);
      const units = toUnits(threshold);
      const b = await balances(c);
      // The proof checks the vault, so the amount being proven moves into
      // it and stays there until the proof ends. If you hold less, nothing
      // extra moves and the answer is no.
      if (b.vault < units && b.wallet > 0n) {
        const move = units - b.vault < b.wallet ? units - b.vault : b.wallet;
        await depositToVault(c, move, step);
      }
      step("sign");
      const { hash, receipt } = await write(c, "createProof", [units, BigInt(lockSeconds), getAddress(reader)]);
      step("confirm");
      let pid = null;
      for (const log of receipt.logs) {
        if (log.address.toLowerCase() !== VAULT.toLowerCase()) continue;
        try {
          const ev = decodeEventLog({ abi: VAULT_ABI, data: log.data, topics: log.topics });
          if (ev.eventName === "ProofCreated") pid = ev.args.proofId;
        } catch {}
      }
      if (pid === null) throw new Error("The proof was created but I couldn't read its number. Check your activity.");
      const id = "k" + pid.toString();
      let holds = false;
      try {
        holds = await readProofAnswer(c, pid);
      } catch {}
      const label = String(readerLabel || "").trim() || short(reader);
      store.labels[id] = label;
      const p = {
        id,
        threshold: Number(threshold),
        reader: getAddress(reader),
        readerLabel: label,
        createdAt: Date.now(),
        expiresAt: Date.now() + lockSeconds * 1000,
        status: "active",
        holds,
        tx: hash,
      };
      acct(a).proofs.unshift(p);
      record(
        a,
        { kind: "proof", title: "Proof for " + label, counterparty: "holds at least " + fmt(threshold), amount: 0, publicNote: "Proof created · result readable by one address" },
        hash,
      );
      step("done");
      return p;
    } catch (e) {
      throw human(e);
    }
  },

  async proofs(a) {
    const list = acct(a).proofs;
    for (const p of list) if (p.status === "active" && p.expiresAt < Date.now()) p.status = "expired";
    save();
    return [...list];
  },

  async revokeProof(a, id) {
    const p = acct(a).proofs.find((x) => x.id === id);
    const msg =
      "A proof can't be taken back once it's on chain. It ends on " + (p ? day(p.expiresAt) : "its end date") + ", and only you and the reader can see the answer.";
    notice(msg);
    throw new Error(msg);
  },

  async checkProof(id) {
    if (!isRealProof(id)) return null;
    const pid = BigInt(String(id).slice(1));
    let r;
    try {
      r = await publicClient.readContract({ address: VAULT, abi: VAULT_ABI, functionName: "getProof", args: [pid] });
    } catch {
      return null;
    }
    const [holder, verifier, threshold, createdAt, expiresAt] = r;
    const exp = Number(expiresAt) * 1000;
    const out = {
      id,
      threshold: fromUnits(threshold),
      reader: verifier,
      readerLabel: store.labels[id] || short(verifier),
      owner: holder,
      createdAt: Number(createdAt) * 1000,
      expiresAt: exp,
      status: exp < Date.now() ? "expired" : "active",
      holds: false,
    };
    if (out.status !== "active") return out;
    const viewer = await connectedAccount();
    if (viewer && (viewer.toLowerCase() === holder.toLowerCase() || viewer.toLowerCase() === verifier.toLowerCase())) {
      try {
        out.holds = await readProofAnswer(await ctx(viewer), pid);
      } catch (e) {
        out.status = "not read yet";
        notice(human(e).message);
      }
    }
    return out;
  },

  async activity(a) {
    return [...acct(a).activity];
  },
};

async function readProofAnswer(c, pid) {
  const r = await publicClient.readContract({ address: VAULT, abi: VAULT_ABI, functionName: "getProof", args: [pid] });
  const h = r[5];
  const out = await decrypt(c, [{ encryptedValue: h, contractAddress: VAULT }]);
  const v = out[h];
  return v === true || v === 1n || v === "true" || v === 1;
}
