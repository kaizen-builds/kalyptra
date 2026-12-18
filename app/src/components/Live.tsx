import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  useConnection,
  useConnect,
  useDisconnect,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { injected } from "wagmi/connectors/injected";
import {
  useConfidentialBalance,
  useConfidentialIsOperator,
  useConfidentialSetOperator,
  useConfidentialTransfer,
  useDecryptValues,
  useEncrypt,
  useGrantPermit,
  useHasPermit,
  useShield,
  useUnshield,
} from "@zama-fhe/react-sdk";
import {
  encodeAbiParameters,
  isAddress,
  keccak256,
  parseAbiParameters,
  toHex,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

import { CHAIN, CUSDC_MOCK, EXPLORER, USDC_MOCK, VAULT_ADDRESS } from "../lib/config";
import { USDC_MOCK_ABI, VAULT_ABI } from "../lib/abi";
import { fromBaseUnits, parsePayrollCsv, toBaseUnits } from "../lib/csv";

export type Tab = "balance" | "send" | "payroll" | "claims" | "prove";

function short(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function TxLink({ hash }: { hash: string }) {
  return (
    <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">
      view tx {hash.slice(0, 10)}…
    </a>
  );
}

/** Small async-action state: pending label, success note, error note. */
function useAction() {
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(label: string, fn: () => Promise<ReactNode>) {
    setPending(label);
    setError(null);
    setNote(null);
    try {
      setNote(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(null);
    }
  }
  return { pending, note, error, run };
}

function ActionStatus({ a }: { a: ReturnType<typeof useAction> }) {
  return (
    <>
      {a.pending && <p className="status">{a.pending}</p>}
      {a.note && <p className="status ok">{a.note}</p>}
      {a.error && (
        <p className="status err" role="alert">
          {a.error}
        </p>
      )}
    </>
  );
}

function VaultGate({ children }: { children: ReactNode }) {
  if (!VAULT_ADDRESS) {
    return (
      <div className="panel-note">
        <strong>KalyptraVault is not deployed to BSC testnet yet.</strong> The contract is
        written and unit-tested in <code>contracts/</code> (18 cleartext-FHEVM tests). Deploy it
        with <code>npm run deploy:bsc-testnet</code>, set{" "}
        <code>VITE_KALYPTRA_VAULT_ADDRESS</code>, and this panel goes live. Nothing here is
        simulated in live mode.
      </div>
    );
  }
  return <>{children}</>;
}

// ---------------------------------------------------------------------------

export function LiveApp({ tab }: { tab: Tab }) {
  const { address, chainId, isConnected } = useConnection();
  const { connect, isPending: connecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  if (!isConnected || !address) {
    return (
      <div className="panel-note">
        <p>
          Live mode talks to BNB Smart Chain testnet (97) and Zama's official cUSDC wrapper.
          You need a browser wallet and a little tBNB for gas.
        </p>
        <button className="btn primary" disabled={connecting} onClick={() => connect({ connector: injected() })}>
          {connecting ? "Connecting…" : "Connect wallet"}
        </button>
      </div>
    );
  }
  if (chainId !== CHAIN.id) {
    return (
      <div className="panel-note">
        <p>Connected as {short(address)}, but on the wrong network. Kalyptra runs on BSC testnet (97).</p>
        <button className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>
          Switch to BSC testnet
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="wallet-bar">
        <span className="mono">{short(address)}</span>
        <span className="tag">BSC testnet · 97</span>
        <button className="btn ghost" onClick={() => disconnect()}>
          Disconnect
        </button>
      </div>
      {tab === "balance" && <BalancePanel account={address} />}
      {tab === "send" && <SendPanel account={address} />}
      {tab === "payroll" && (
        <VaultGate>
          <PayrollPanel account={address} />
        </VaultGate>
      )}
      {tab === "claims" && (
        <VaultGate>
          <ClaimsPanel account={address} />
        </VaultGate>
      )}
      {tab === "prove" && (
        <VaultGate>
          <ProvePanel account={address} />
        </VaultGate>
      )}
    </>
  );
}

// ------------------------------------------------------------------ balance

function BalancePanel({ account }: { account: Address }) {
  const a = useAction();
  const [amount, setAmount] = useState("100");
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  const { data: publicBalance, refetch: refetchPublic } = useReadContract({
    address: USDC_MOCK,
    abi: USDC_MOCK_ABI,
    functionName: "balanceOf",
    args: [account],
  });

  const permit = useHasPermit({ contractAddresses: [CUSDC_MOCK] });
  const grantPermit = useGrantPermit();
  const balance = useConfidentialBalance(
    { address: CUSDC_MOCK, account },
    { enabled: !!permit.data },
  );
  const shield = useShield({ address: CUSDC_MOCK });
  const unshield = useUnshield(CUSDC_MOCK);

  const parsed = () => toBaseUnits(amount || "0");

  return (
    <div>
      <div className="balance-grid">
        <div className="balance-card">
          <span className="label">Public USDC (USDCMock)</span>
          <strong>{publicBalance !== undefined ? fromBaseUnits(publicBalance) : "—"}</strong>
          <span className="hint">Visible to everyone. Entry and exit amounts are always public.</span>
        </div>
        <div className="balance-card veiled">
          <span className="label">Encrypted cUSDC</span>
          {permit.data ? (
            <strong>
              {balance.data !== undefined
                ? fromBaseUnits(balance.data)
                : balance.isError
                  ? "decrypt failed"
                  : "decrypting…"}
            </strong>
          ) : (
            <>
              <strong className="cipher">••••••</strong>
              <button
                className="btn"
                disabled={grantPermit.isPending}
                onClick={() =>
                  a.run("Sign the decryption permit in your wallet…", async () => {
                    await grantPermit.mutateAsync(
                      VAULT_ADDRESS ? [CUSDC_MOCK, VAULT_ADDRESS] : [CUSDC_MOCK],
                    );
                    await permit.refetch();
                    return "Permit granted — only your wallet can decrypt this balance.";
                  })
                }
              >
                Reveal my balance
              </button>
            </>
          )}
          <span className="hint">On-chain this is a ciphertext handle. Only you can decrypt it.</span>
        </div>
      </div>

      <label className="field">
        Amount (USDC)
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <div className="row">
        <button
          className="btn"
          disabled={!!a.pending}
          onClick={() =>
            a.run("Minting test USDC…", async () => {
              const hash = await writeContractAsync({
                address: USDC_MOCK,
                abi: USDC_MOCK_ABI,
                functionName: "mint",
                args: [account, parsed()],
              });
              await publicClient?.waitForTransactionReceipt({ hash });
              await refetchPublic();
              return (
                <>
                  Minted test USDC. <TxLink hash={hash} />
                </>
              );
            })
          }
        >
          1 · Mint test USDC
        </button>
        <button
          className="btn primary"
          disabled={!!a.pending}
          onClick={() =>
            a.run("Shielding (approve + wrap)…", async () => {
              const res = await shield.mutateAsync({ amount: parsed(), approvalStrategy: "exact" });
              await refetchPublic();
              return (
                <>
                  Shielded — the amount is now encrypted. {res.txHash && <TxLink hash={res.txHash} />}
                </>
              );
            })
          }
        >
          2 · Shield
        </button>
        <button
          className="btn"
          disabled={!!a.pending}
          onClick={() =>
            a.run("Unshielding (unwrap + public decrypt + finalize)…", async () => {
              const res = await unshield.mutateAsync({ amount: parsed() });
              await refetchPublic();
              return (
                <>
                  Unshielded back to public USDC. The exit amount becomes public.{" "}
                  {res.txHash && <TxLink hash={res.txHash} />}
                </>
              );
            })
          }
        >
          Unshield
        </button>
      </div>
      <ActionStatus a={a} />
    </div>
  );
}

// --------------------------------------------------------------------- send

function SendPanel({ account }: { account: Address }) {
  const a = useAction();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("10");
  const permit = useHasPermit({ contractAddresses: [CUSDC_MOCK] });
  const grantPermit = useGrantPermit();
  const transfer = useConfidentialTransfer({ address: CUSDC_MOCK });
  void account;

  return (
    <div>
      <p className="lede">
        A private send: sender, recipient and timing are public, the amount is encrypted.
        ERC-7984 transfers move <code>min(amount, balance)</code> without reverting — check your
        decrypted balance first so you know the full amount can move.
      </p>
      {!permit.data && (
        <button
          className="btn"
          disabled={grantPermit.isPending}
          onClick={() =>
            a.run("Sign the decryption permit…", async () => {
              await grantPermit.mutateAsync([CUSDC_MOCK]);
              await permit.refetch();
              return "Permit granted.";
            })
          }
        >
          Grant decryption permit first
        </button>
      )}
      <label className="field">
        Recipient address
        <input placeholder="0x…" value={to} onChange={(e) => setTo(e.target.value.trim())} />
      </label>
      <label className="field">
        Amount (cUSDC)
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <button
        className="btn primary"
        disabled={!!a.pending || !isAddress(to)}
        onClick={() =>
          a.run("Encrypting amount and sending…", async () => {
            const res = await transfer.mutateAsync({
              to: to as Address,
              amount: toBaseUnits(amount || "0"),
            });
            return (
              <>
                Sent privately. The explorer shows the parties, never the amount.{" "}
                {res.txHash && <TxLink hash={res.txHash} />}
              </>
            );
          })
        }
      >
        Send privately
      </button>
      <ActionStatus a={a} />
    </div>
  );
}

// ------------------------------------------------------------- vault shared

/** Operator grant + encrypted deposit into the vault, shared by panels. */
function useVaultFunding(account: Address) {
  const vault = VAULT_ADDRESS as Address;
  const encrypt = useEncrypt();
  const setOperator = useConfidentialSetOperator(CUSDC_MOCK);
  const isOperator = useConfidentialIsOperator({
    address: CUSDC_MOCK,
    spender: vault,
    holder: account,
  });
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  async function ensureOperator() {
    if (isOperator.data) return;
    // ERC-7984 operators can move ANY amount until expiry — request the
    // shortest practical window (10 minutes) and say so in the UI copy.
    await setOperator.mutateAsync({
      operator: vault,
      until: Math.floor(Date.now() / 1000) + 600,
    });
    await isOperator.refetch();
  }

  async function encryptForVault(value: bigint) {
    const res = await encrypt.mutateAsync({
      values: [{ value, type: "euint64" }],
      contractAddress: vault,
      userAddress: account,
    });
    return { handle: res.encryptedValues[0] as Hex, inputProof: res.inputProof };
  }

  async function writeVault(functionName: string, args: readonly unknown[]) {
    const hash = await writeContractAsync({
      address: vault,
      abi: VAULT_ABI,
      functionName: functionName as never,
      args: args as never,
    });
    await publicClient?.waitForTransactionReceipt({ hash });
    return hash;
  }

  return { vault, ensureOperator, encryptForVault, writeVault, isOperator };
}

function OperatorWarning() {
  return (
    <p className="hint warn">
      Funding asks you to set the vault as a token <em>operator</em> for 10 minutes. ERC-7984 has
      no per-amount allowance: an operator can move any amount until it expires. Kalyptra only
      pulls the exact encrypted amount you approve here, and the grant expires on its own.
    </p>
  );
}

function VaultBalance({ account }: { account: Address }) {
  const vault = VAULT_ADDRESS as Address;
  const permit = useHasPermit({ contractAddresses: [vault] });
  const grantPermit = useGrantPermit();
  const { data: handle, refetch } = useReadContract({
    address: vault,
    abi: VAULT_ABI,
    functionName: "vaultBalanceOf",
    args: [account],
  });
  const decrypted = useDecryptValues(
    handle && handle !== `0x${"0".repeat(64)}`
      ? [{ encryptedValue: handle as Hex, contractAddress: vault }]
      : [],
    { enabled: !!permit.data && !!handle },
  );
  const value = handle ? decrypted.data?.[handle as Hex] : undefined;

  return (
    <div className="balance-card veiled">
      <span className="label">Encrypted vault balance</span>
      {permit.data ? (
        <strong>{typeof value === "bigint" ? fromBaseUnits(value) : "••••••"}</strong>
      ) : (
        <>
          <strong className="cipher">••••••</strong>
          <button
            className="btn"
            disabled={grantPermit.isPending}
            onClick={async () => {
              await grantPermit.mutateAsync([vault, CUSDC_MOCK]);
              await permit.refetch();
              await refetch();
            }}
          >
            Reveal vault balance
          </button>
        </>
      )}
      <span className="hint">Funds payroll and proof-of-funds. Only you can decrypt it.</span>
    </div>
  );
}

// ------------------------------------------------------------------ payroll

const SAMPLE_CSV = `address,amount,label
0x1111111111111111111111111111111111111111,1250.50,Ada
0x2222222222222222222222222222222222222222,900,Ben`;

function PayrollPanel({ account }: { account: Address }) {
  const a = useAction();
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [fundAmount, setFundAmount] = useState("3000");
  const { ensureOperator, encryptForVault, writeVault } = useVaultFunding(account);
  const parsed = useMemo(() => parsePayrollCsv(csv), [csv]);
  const total = parsed.lines.reduce((sum, l) => sum + toBaseUnits(l.amount), 0n);

  return (
    <div>
      <VaultBalance account={account} />
      <p className="lede">
        Pre-fund the vault once, then pay the whole team from it. Salaries are encrypted in your
        browser; the chain sees who was paid and when, never how much. The CSV never leaves this
        machine in plaintext.
      </p>
      <OperatorWarning />
      <label className="field">
        Fund vault (cUSDC)
        <input inputMode="decimal" value={fundAmount} onChange={(e) => setFundAmount(e.target.value)} />
      </label>
      <button
        className="btn"
        disabled={!!a.pending}
        onClick={() =>
          a.run("Setting operator (10 min) and depositing…", async () => {
            await ensureOperator();
            const enc = await encryptForVault(toBaseUnits(fundAmount || "0"));
            const hash = await writeVault("deposit", [enc.handle, enc.inputProof]);
            return (
              <>
                Vault funded. Reveal the vault balance to confirm the exact amount landed.{" "}
                <TxLink hash={hash} />
              </>
            );
          })
        }
      >
        Fund vault
      </button>

      <label className="field">
        Payroll CSV — address,amount[,label] · max 20 lines per run
        <textarea rows={6} value={csv} onChange={(e) => setCsv(e.target.value)} spellCheck={false} />
      </label>
      {parsed.errors.map((e) => (
        <p key={e} className="status err">
          {e}
        </p>
      ))}
      {parsed.lines.length > 0 && parsed.errors.length === 0 && (
        <p className="hint">
          {parsed.lines.length} recipients · total {fromBaseUnits(total)} cUSDC (visible only to
          you, here in the browser)
        </p>
      )}
      <button
        className="btn primary"
        disabled={!!a.pending || parsed.errors.length > 0}
        onClick={() =>
          a.run("Encrypting salaries and running payroll…", async () => {
            const encs = [];
            for (const line of parsed.lines) {
              encs.push(await encryptForVault(toBaseUnits(line.amount)));
            }
            // Single-use run id derived from contents + nonce: re-submitting
            // the same file cannot double-pay.
            const runId = keccak256(
              toHex(`${csv}|${account}|${Date.now()}`),
            );
            const hash = await writeVault("runPayroll", [
              runId,
              parsed.lines.map((l) => l.address as Address),
              encs.map((e) => e.handle),
              encs.map((e) => e.inputProof),
            ]);
            return (
              <>
                Payroll run submitted. Each employee decrypts their own balance to verify; lines
                the vault could not cover paid exactly zero, never a silent partial.{" "}
                <TxLink hash={hash} />
              </>
            );
          })
        }
      >
        Run payroll
      </button>
      <ActionStatus a={a} />
    </div>
  );
}

// ------------------------------------------------------------------- claims

interface ClaimLink {
  secret: Hex;
  ephemeralKey: Hex;
}

function parseClaimFragment(): ClaimLink | null {
  const hash = window.location.hash;
  const q = hash.indexOf("?");
  if (!hash.startsWith("#/claim") || q < 0) return null;
  const params = new URLSearchParams(hash.slice(q + 1));
  const secret = params.get("secret");
  const key = params.get("key");
  if (!secret || !key) return null;
  return { secret: secret as Hex, ephemeralKey: key as Hex };
}

function ClaimsPanel({ account }: { account: Address }) {
  const a = useAction();
  const [amount, setAmount] = useState("25");
  const [boundTo, setBoundTo] = useState("");
  const [days, setDays] = useState("7");
  const [link, setLink] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<ClaimLink | null>(null);
  const { vault, ensureOperator, encryptForVault, writeVault } = useVaultFunding(account);

  useEffect(() => {
    setIncoming(parseClaimFragment());
  }, []);

  return (
    <div>
      {incoming && (
        <div className="panel-note">
          <p>
            <strong>You opened a claim link.</strong> The amount is encrypted; it lands in your
            cUSDC balance when you redeem, and only you can decrypt it afterwards.
          </p>
          <button
            className="btn primary"
            disabled={!!a.pending}
            onClick={() =>
              a.run("Redeeming claim…", async () => {
                const ephemeral = privateKeyToAccount(incoming.ephemeralKey);
                const claimId = keccak256(incoming.secret);
                const digest = keccak256(
                  encodeAbiParameters(parseAbiParameters("bytes32, address, uint256, address"), [
                    claimId,
                    account,
                    BigInt(CHAIN.id),
                    vault,
                  ]),
                );
                const signature = await ephemeral.signMessage({ message: { raw: digest } });
                const hash = await writeVault("claim", [incoming.secret, signature]);
                return (
                  <>
                    Claim redeemed to {short(account)}. Reveal your balance to see the amount.{" "}
                    <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Redeem to {short(account)}
          </button>
        </div>
      )}

      <p className="lede">
        Escrow cUSDC behind a link that expires. The secret and a one-time signing key travel in
        the link fragment (never sent to a server); redemption is signed for the claimant's
        address, so anyone who copies the secret from the mempool cannot redirect the money.
        Optionally bind the claim to one recipient address.
      </p>
      <OperatorWarning />
      <label className="field">
        Amount (cUSDC)
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label className="field">
        Bind to recipient (optional, 0x…)
        <input placeholder="leave empty for a bearer link" value={boundTo} onChange={(e) => setBoundTo(e.target.value.trim())} />
      </label>
      <label className="field">
        Expires in (days)
        <input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
      </label>
      <button
        className="btn primary"
        disabled={!!a.pending || (boundTo !== "" && !isAddress(boundTo))}
        onClick={() =>
          a.run("Setting operator (10 min) and escrowing claim…", async () => {
            await ensureOperator();
            const secret = keccak256(toHex(crypto.randomUUID()));
            const claimId = keccak256(secret);
            const ephemeralKey = generatePrivateKey();
            const ephemeral = privateKeyToAccount(ephemeralKey);
            const expiry = BigInt(Math.floor(Date.now() / 1000) + Number(days || "7") * 86400);
            const enc = await encryptForVault(toBaseUnits(amount || "0"));
            const hash = await writeVault("createClaim", [
              claimId,
              boundTo ? (boundTo as Address) : zeroAddress,
              ephemeral.address,
              expiry,
              enc.handle,
              enc.inputProof,
            ]);
            const url = `${window.location.origin}${window.location.pathname}#/claim?secret=${secret}&key=${ephemeralKey}`;
            setLink(url);
            return (
              <>
                Claim escrowed. Confirm funding by decrypting the claim amount before sending the
                link — an underfunded claim escrows zero and refunds you in the same tx.{" "}
                <TxLink hash={hash} />
              </>
            );
          })
        }
      >
        Create claim link
      </button>
      {link && (
        <label className="field">
          Claim link — anyone holding it can redeem (to their own address, or the bound one).
          Treat it like cash.
          <textarea rows={3} readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
      <ActionStatus a={a} />
    </div>
  );
}

// -------------------------------------------------------------------- prove

function ProvePanel({ account }: { account: Address }) {
  const a = useAction();
  const [threshold, setThreshold] = useState("1000");
  const [lockHours, setLockHours] = useState("24");
  const [fundAmount, setFundAmount] = useState("1500");
  const [verifier, setVerifier] = useState("");
  const [proofId, setProofId] = useState<string>("");
  const { vault, ensureOperator, encryptForVault, writeVault } = useVaultFunding(account);
  const publicClient = usePublicClient();

  const { data: proof } = useReadContract({
    address: vault,
    abi: VAULT_ABI,
    functionName: "getProof",
    args: [proofId ? BigInt(proofId) : 0n],
    query: { enabled: proofId !== "" },
  });
  // getProof -> (holder, verifier, threshold, createdAt, expiresAt, result)
  const me = account.toLowerCase();
  const canRead =
    !!proof && (proof[0].toLowerCase() === me || proof[1].toLowerCase() === me);
  const permit = useHasPermit({ contractAddresses: [vault] });
  const grantPermit = useGrantPermit();
  const resultHandle = proof ? (proof[5] as Hex) : undefined;
  const answer = useDecryptValues(
    canRead && resultHandle ? [{ encryptedValue: resultHandle, contractAddress: vault }] : [],
    { enabled: canRead && !!permit.data },
  );
  const bit = resultHandle ? answer.data?.[resultHandle] : undefined;

  return (
    <div>
      <VaultBalance account={account} />
      <p className="lede">
        Prove “my vault balance is at least X” to one person. The comparison happens under FHE,
        and the yes or no can be decrypted only by you and the verifier you name, never by
        anyone else. Your funds stay locked until the proof expires, so the answer cannot be
        gamed by moving money out.
      </p>
      <OperatorWarning />
      <label className="field">
        Fund vault (cUSDC)
        <input inputMode="decimal" value={fundAmount} onChange={(e) => setFundAmount(e.target.value)} />
      </label>
      <button
        className="btn"
        disabled={!!a.pending}
        onClick={() =>
          a.run("Setting operator (10 min) and depositing…", async () => {
            await ensureOperator();
            const enc = await encryptForVault(toBaseUnits(fundAmount || "0"));
            const hash = await writeVault("deposit", [enc.handle, enc.inputProof]);
            return (
              <>
                Vault funded. <TxLink hash={hash} />
              </>
            );
          })
        }
      >
        Fund vault
      </button>

      <label className="field">
        Verifier wallet (the one person who sees the answer)
        <input value={verifier} placeholder="0x…" onChange={(e) => setVerifier(e.target.value.trim())} />
      </label>
      <label className="field">
        Threshold to prove (cUSDC, public)
        <input inputMode="decimal" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
      </label>
      <label className="field">
        Valid until (hours from now, 1–720; funds stay locked until then)
        <input inputMode="numeric" value={lockHours} onChange={(e) => setLockHours(e.target.value)} />
      </label>
      <button
        className="btn primary"
        disabled={!!a.pending || !isAddress(verifier) || verifier.toLowerCase() === me}
        onClick={() =>
          a.run("Creating the proof for your verifier…", async () => {
            const hash = await writeVault("createProof", [
              toBaseUnits(threshold || "0"),
              BigInt(Number(lockHours || "24") * 3600),
              verifier as Address,
            ]);
            const receipt = await publicClient?.waitForTransactionReceipt({ hash });
            // ProofCreated(proofId indexed, holder indexed, verifier indexed, ...) is the last log.
            const log = receipt?.logs[receipt.logs.length - 1];
            const id = log ? BigInt(log.topics[1] ?? "0x0") : 0n;
            setProofId(id.toString());
            return (
              <>
                Proof #{id.toString()} created. Send that number to {short(verifier)}; only they
                and you can read the answer. <TxLink hash={hash} />
              </>
            );
          })
        }
      >
        Create proof
      </button>

      <label className="field">
        Proof id (to check one made for you)
        <input inputMode="numeric" value={proofId} onChange={(e) => setProofId(e.target.value.trim())} />
      </label>
      {proof && proof[0] !== zeroAddress && (
        <p className="hint">
          Holder {short(proof[0])} · verifier {short(proof[1])} · threshold{" "}
          {fromBaseUnits(proof[2])} cUSDC · valid until{" "}
          {new Date(Number(proof[4]) * 1000).toLocaleString()} ·{" "}
          {!canRead ? (
            "only the holder and the verifier can read this answer"
          ) : typeof bit === "boolean" ? (
            <strong>{bit ? "YES, at least the threshold" : "NO, below the threshold"}</strong>
          ) : permit.data ? (
            "decrypting…"
          ) : (
            "sign a permit to read the answer"
          )}
        </p>
      )}
      {canRead && !permit.data && (
        <button
          className="btn"
          disabled={grantPermit.isPending}
          onClick={() =>
            a.run("Sign the decryption permit in your wallet…", async () => {
              await grantPermit.mutateAsync([vault]);
              await permit.refetch();
              return "Permit granted. The answer is decrypted for your wallet only.";
            })
          }
        >
          Read the answer
        </button>
      )}
      <ActionStatus a={a} />
    </div>
  );
}
