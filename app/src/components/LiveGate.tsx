// Live KalyptraYieldGate flows on BSC testnet: real deposits, refusals,
// exits, portfolio and the named-auditor read. Sample mode lives in
// Vaults.tsx and runs the same checks in the browser.
import { useEffect, useState, type ReactNode } from "react";
import {
  useConnect,
  useConnection,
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
  useDecryptValues,
  useEncrypt,
  useGrantPermit,
  useHasPermit,
  useShield,
} from "@zama-fhe/react-sdk";
import { isAddress, parseAbiItem, type Address, type Hex } from "viem";

import { CHAIN, CUSDC_MOCK, EXPLORER, GATE_ADDRESS, GATE_DEPLOY_BLOCK, USDC_MOCK } from "../lib/config";
import { GATE_ABI, USDC_MOCK_ABI } from "../lib/abi";
import { fromBaseUnits, parseUsdcAmount, requireAmount } from "../lib/csv";
import { confirmTx, describeError } from "../lib/tx";
import { DEMO_AUDITOR, VAULTS, exitQuote, lockLabel, minApyCheck, pct, quote, type VaultTerms } from "../lib/vaults";
import { AmountField, I, More } from "./ui";

const ZERO_HANDLE = `0x${"0".repeat(64)}`;
const amt = (v: bigint) => `${fromBaseUnits(v)} cUSDC`;
const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const when = (s: number) => new Date(s * 1000).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });

export function TxLink({ hash, label = "View on BscScan" }: { hash: string; label?: string }) {
  return (
    <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">
      {label}
    </a>
  );
}
export function AddrLink({ address, label }: { address: string; label?: string }) {
  return (
    <a href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer">
      {label ?? shortAddr(address)}
    </a>
  );
}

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
      setError(describeError(e));
    } finally {
      setPending(null);
    }
  }
  return { pending, note, error, run };
}
function ActionStatus({ a }: { a: ReturnType<typeof useAction> }) {
  return (
    <>
      {a.pending && (
        <p className="status" role="status">
          <span className="spin" aria-hidden="true" />
          {a.pending}
        </p>
      )}
      {a.note && <p className="status ok">{a.note}</p>}
      {a.error && (
        <p className="status err" role="alert">
          {a.error}
        </p>
      )}
    </>
  );
}

/** On-chain vault state for the catalogue: depositor counts and pause flags. */
export function useGateVaults() {
  const reads = VAULTS.map((v) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- fixed catalogue
    useReadContract({
      address: GATE_ADDRESS,
      abi: GATE_ABI,
      functionName: "getVault",
      args: [BigInt(v.id)],
      query: { refetchInterval: 15_000 },
    }),
  );
  return reads.map((r) => {
    const d = r.data as { depositors: number; paused: boolean; curator: Address } | undefined;
    return d ? { depositors: Number(d.depositors), paused: d.paused, curator: d.curator } : null;
  });
}

function ConnectBox({ goSample }: { goSample?: () => void }) {
  const { connect, isPending, error } = useConnect();
  return (
    <>
      <p className="hint">
        Live mode makes real transactions on BNB Chain testnet. Test money only. You need a wallet such as{" "}
        <a href="https://metamask.io/download/" target="_blank" rel="noreferrer">MetaMask</a>,{" "}
        <a href="https://rabby.io/" target="_blank" rel="noreferrer">Rabby</a> or{" "}
        <a href="https://trustwallet.com/download" target="_blank" rel="noreferrer">Trust Wallet</a>, and a little test BNB
        for fees from the{" "}
        <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">
          BNB testnet faucet
        </a>
        . The faucet now asks for 0.002 mainnet BNB in the wallet. On a phone, open this page inside your wallet browser.
        There is no WalletConnect QR yet. After connecting, the deposit sheet mints test USDC, then shields it into private
        cUSDC. Shield amounts are public, so shield a different amount from your deposit, or shield earlier.
      </p>
      <button type="button" className="btn primary" disabled={isPending} onClick={() => connect({ connector: injected() })}>
        {isPending ? "Connecting…" : "Connect wallet"}
      </button>
      {error && (
        <p className="status err" role="alert">
          {/provider not found/i.test(error.message)
            ? "No browser wallet found. Install MetaMask, Rabby or Trust Wallet, or open this page in your wallet browser on your phone."
            : error.message}
        </p>
      )}
      {goSample && (
        <button type="button" className="btn" onClick={goSample}>
          Use the sample account instead
        </button>
      )}
    </>
  );
}

function useGateWrite(account: Address) {
  const encrypt = useEncrypt();
  const setOperator = useConfidentialSetOperator(CUSDC_MOCK);
  const isOperator = useConfidentialIsOperator({ address: CUSDC_MOCK, spender: GATE_ADDRESS, holder: account });
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  async function ensureOperator() {
    if (isOperator.data) return;
    // ERC-7984 operators can move any amount until expiry: shortest window.
    await setOperator.mutateAsync({ operator: GATE_ADDRESS, until: Math.floor(Date.now() / 1000) + 600 });
    await isOperator.refetch();
  }
  async function deposit(vaultId: number, value: bigint) {
    await ensureOperator();
    const enc = await encrypt.mutateAsync({
      values: [{ value, type: "euint64" }],
      contractAddress: GATE_ADDRESS,
      userAddress: account,
    });
    const hash = await writeContractAsync({
      address: GATE_ADDRESS,
      abi: GATE_ABI,
      functionName: "deposit",
      args: [BigInt(vaultId), enc.encryptedValues[0] as Hex, enc.inputProof],
    });
    await confirmTx(publicClient, hash);
    return hash;
  }
  async function exit(vaultId: number) {
    const hash = await writeContractAsync({
      address: GATE_ADDRESS,
      abi: GATE_ABI,
      functionName: "exit",
      args: [BigInt(vaultId)],
    });
    await confirmTx(publicClient, hash);
    return hash;
  }
  return { deposit, exit };
}

/** Decrypt one gate handle for the connected wallet, after a permit grant. */
function useGateDecrypt(handle: Hex | undefined, enabled: boolean) {
  const permit = useHasPermit({ contractAddresses: [GATE_ADDRESS] });
  const grantPermit = useGrantPermit();
  const decrypted = useDecryptValues(
    handle && handle !== ZERO_HANDLE ? [{ encryptedValue: handle, contractAddress: GATE_ADDRESS }] : [],
    { enabled: enabled && !!permit.data && !!handle && handle !== ZERO_HANDLE },
  );
  return {
    permit: !!permit.data,
    grant: async () => {
      await grantPermit.mutateAsync([GATE_ADDRESS, CUSDC_MOCK]);
      await permit.refetch();
    },
    granting: grantPermit.isPending,
    value: handle ? decrypted.data?.[handle] : undefined,
    refetch: decrypted.refetch,
  };
}

// ------------------------------------------------------------------ sheets

export function LiveDepositSheet({ v, goSample }: { v: VaultTerms; goSample?: () => void }) {
  const { address, chainId, isConnected } = useConnection();
  const { switchChain } = useSwitchChain();
  const [amount, setAmount] = useState(v.id === 1 ? "1000" : "500");
  const [minApy, setMinApy] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const parsed = parseUsdcAmount(amount);
  const mintA = useAction();
  const shieldA = useAction();
  const depA = useAction();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const shield = useShield({ address: CUSDC_MOCK });

  const eligible = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "isEligible",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address && v.gated },
  });
  const publicBalance = useReadContract({
    address: USDC_MOCK,
    abi: USDC_MOCK_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
  const permit = useHasPermit({ contractAddresses: [CUSDC_MOCK] });
  const balance = useConfidentialBalance(
    { address: CUSDC_MOCK, account: address as Address },
    { enabled: !!address && !!permit.data },
  );
  const gate = useGateWrite((address ?? DEMO_AUDITOR) as Address);
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const posDec = useGateDecrypt(position.data as Hex | undefined, !!address);
  const gateVaults = useGateVaults();
  const paused = !!gateVaults[v.id]?.paused;

  if (!isConnected || !address) return <ConnectBox goSample={goSample} />;
  if (chainId !== CHAIN.id)
    return (
      <>
        <p className="st warn">Your wallet is on another network. Kalyptra runs on BNB Chain testnet.</p>
        <button type="button" className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>
          Switch to BNB Chain testnet
        </button>
      </>
    );

  const notEligible = v.gated && eligible.data === false;
  const minBps = Math.round((parseFloat(minApy) || 0) * 100);
  const apyRefusal = minApyCheck(v.apyBps, minBps);
  const blocked = paused || notEligible || !!apyRefusal;
  const hasPosition = !!position.data && position.data !== ZERO_HANDLE;
  return (
    <>
      <p className="hint">
        Gate contract <AddrLink address={GATE_ADDRESS} /> on BNB testnet. Strategy is a mock. APY is simulated.
      </p>
      {notEligible && (
        <div className="egate">
          <p>Approved wallets only. Yours ({shortAddr(address)}) is not on the list, so the contract will refuse this deposit.</p>
          <p className="hint">Deposit is blocked before submission. On chain it would revert with NotEligible and nothing would move.</p>
        </div>
      )}
      {paused && <p className="st warn">This vault is paused by the curator on chain. Deposit is blocked before submission. Exits stay open.</p>}
      {hasPosition && (
        <p className="st warn">Top-up warning: depositing again resets the lock and yield accrual on your whole position. New unlock would be {when(Math.floor(Date.now() / 1000) + v.lockSeconds)}.</p>
      )}
      {v.auditor ? (
        <p className="hint">
          {v.auditor.label} (<AddrLink address={v.auditor.address} />) can read your position. Access was set at vault
          creation and cannot be taken back.
        </p>
      ) : (
        <p className="hint">No auditor on this vault. Only you can read your position.</p>
      )}
      <div className="f">
        <label className="lbl" htmlFor="live-min-apy">Your minimum APY % (optional intent rule)</label>
        <input id="live-min-apy" inputMode="decimal" value={minApy} onChange={(e) => { setMinApy(e.target.value); setDone(false); setConfirming(false); }} placeholder={`Vault simulated ${pct(v.apyBps)}`} />
        {apyRefusal && <p className="err" role="alert">{apyRefusal.plain} Receipt: minimum {(minBps / 100).toFixed(2)}%, vault simulated {pct(v.apyBps)}.</p>}
      </div>
      <p className="hint">Shield warning: shield amounts are public. Shielding exactly your deposit amount can reveal it. Shield a different amount, or shield earlier.</p>
      <AmountField id="live-amt" label="Amount" value={amount} onChange={(x) => { setAmount(x); setDone(false); setConfirming(false); }} token="cUSDC">
        <p className="hint">
          Min {fromBaseUnits(v.minTicket)} cUSDC. Under the minimum, the whole amount comes straight back and only you can
          decrypt why. Lock {lockLabel(v.lockSeconds)} from this deposit.
        </p>
        {!parsed.ok && <p className="err">{parsed.error}</p>}
        <p className="hint">
          Public test USDC: {publicBalance.data !== undefined ? fromBaseUnits(publicBalance.data as bigint) : "…"}. Private
          balance: {permit.data ? (balance.data !== undefined ? amt(balance.data) : "decrypting…") : "hidden"}.
        </p>
      </AmountField>

      {parsed.ok && quote(v, parsed.value, 365 * 86_400).yieldEarned > v.reserveSeeded && (
        <p className="st warn">Reserve warning: one year of projected yield exceeds the seeded reserve ({fromBaseUnits(v.reserveSeeded)} cUSDC). The live reserve is encrypted and only the curator reads it. If it cannot cover your yield at exit, you get principal with 0 yield, never part.</p>
      )}
      <div className="btnrow">
        <button
          type="button"
          className="btn sm"
          disabled={!!mintA.pending}
          onClick={() =>
            mintA.run("Minting test USDC…", async () => {
              const hash = await writeContractAsync({
                address: USDC_MOCK,
                abi: USDC_MOCK_ABI,
                functionName: "mint",
                args: [address, 2_000_000_000n],
              });
              await confirmTx(publicClient, hash);
              await publicBalance.refetch();
              return <>2,000 test USDC minted. <TxLink hash={hash} /></>;
            })
          }
        >
          1. Get test USDC
        </button>
        <button
          type="button"
          className="btn sm"
          disabled={!!shieldA.pending || !parsed.ok}
          onClick={() =>
            shieldA.run("Shielding into private cUSDC (approve, then shield)…", async () => {
              const res = await shield.mutateAsync({ amount: requireAmount(parsed), approvalStrategy: "exact" });
              await publicBalance.refetch();
              await balance.refetch();
              return <>Shielded. This amount is public; what you do with it next is not. <TxLink hash={res.txHash} /></>;
            })
          }
        >
          2. Shield amount
        </button>
      </div>
      <ActionStatus a={mintA} />
      <ActionStatus a={shieldA} />

      {done ? (
        <p className="status ok" role="status">Deposit done. Change the amount to deposit again.</p>
      ) : confirming ? (
        <>
          <p className="hint">Confirm deposit into {v.name}. Lock {lockLabel(v.lockSeconds)} from this deposit{hasPosition ? ", resetting your existing lock and yield accrual" : ""}.</p>
          <button
            type="button"
            className="btn primary"
            disabled={!!depA.pending || !parsed.ok || blocked}
            onClick={() =>
              depA.run("Encrypting the amount. Confirm in your wallet…", async () => {
                const hash = await gate.deposit(v.id, requireAmount(parsed));
                await position.refetch();
                await balance.refetch();
                setDone(true);
                setConfirming(false);
                return (
                  <>
                    Deposit sent. Reveal your position in Portfolio to check what was kept: under the minimum or over your
                    balance, 0 is kept and the amount comes back. <TxLink hash={hash} />
                  </>
                );
              })
            }
          >
            Confirm deposit into {v.name}
          </button>
          <button type="button" className="btn" onClick={() => setConfirming(false)}>Back</button>
        </>
      ) : (
        <button type="button" className="btn primary" disabled={!parsed.ok || blocked} onClick={() => setConfirming(true)}>
          {paused ? "Paused, deposit blocked" : notEligible ? "Not approved, deposit blocked" : apyRefusal ? "Below your minimum APY, refused" : `3. Review deposit into ${v.name}`}
        </button>
      )}
      <ActionStatus a={depA} />
      {typeof posDec.value === "bigint" && <p className="hint">Your position now: {amt(posDec.value)}</p>}
      <More label="What your wallet is being asked to allow">
        Moving money in asks your wallet to let the gate contract move your cUSDC for 10 minutes. The token has no
        per-amount allowance, so for those 10 minutes the gate could move any amount. Kalyptra only pulls the exact
        encrypted amount you enter, and the permission ends on its own. The curator can never move or decrypt your
        position, and can never block your exit after the lock.
      </More>
    </>
  );
}

export function LiveExitSheet({ v, goSample }: { v: VaultTerms; goSample?: () => void }) {
  const { address, chainId, isConnected } = useConnection();
  const { switchChain } = useSwitchChain();
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const exitA = useAction();
  const gate = useGateWrite((address ?? DEMO_AUDITOR) as Address);
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const unlock = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "unlockAt",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const lastDep = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "lastDepositAt",
    args: address ? [BigInt(v.id), address] : undefined,
    query: { enabled: !!address },
  });
  const posDec = useGateDecrypt(position.data as Hex | undefined, !!address);
  const unlockAt = typeof unlock.data === "bigint" ? Number(unlock.data) : 0;
  const hasPosition = !!position.data && position.data !== ZERO_HANDLE;
  const locked = hasPosition && unlockAt > Math.floor(Date.now() / 1000);
  const pos = typeof posDec.value === "bigint" ? posDec.value : null;
  const since = typeof lastDep.data === "bigint" ? Number(lastDep.data) : 0;
  const xq = pos !== null && since ? exitQuote(v, pos, Math.floor(Date.now() / 1000) - since, true) : null;
  const xqShort = pos !== null && since ? exitQuote(v, pos, Math.floor(Date.now() / 1000) - since, false) : null;

  if (!isConnected || !address) return <ConnectBox goSample={goSample} />;
  if (chainId !== CHAIN.id)
    return (
      <>
        <p className="st warn">Your wallet is on another network. Kalyptra runs on BNB Chain testnet.</p>
        <button type="button" className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>
          Switch to BNB Chain testnet
        </button>
      </>
    );
  return (
    <>
      <div className="pv">
        <div>
          <span>Position</span>
          <span>{!hasPosition ? "None" : typeof posDec.value === "bigint" ? amt(posDec.value) : "encrypted"}</span>
        </div>
        <div>
          <span>Unlocks</span>
          <span>{hasPosition ? (locked ? when(unlockAt) : "Unlocked") : "-"}</span>
        </div>
        <div>
          <span>Exit fee</span>
          <span>{pct(v.exitFeeBps)}{xq ? ` (${amt(xq.exitFee)})` : ""}</span>
        </div>
        {xq && (
          <>
            <div><span>Yield earned (simulated)</span><span>{amt(xq.yieldEarned)}</span></div>
            <div><span>{locked ? "You get after unlock if reserve covers yield" : "You get if reserve covers yield"}</span><span>{amt(xq.payout)}</span></div>
            {xqShort && xq.yieldEarned > 0n && (
              <div><span>You get if reserve is short (yield forfeited)</span><span>{amt(xqShort.payout)}</span></div>
            )}
          </>
        )}
      </div>
      <p className="hint">The live reserve is encrypted and only the curator can read it, so the app cannot promise the yield part. If the reserve is short, exit pays principal minus the exit fee and the full yield is forfeited. Never part yield. Exit is all or nothing, no partial exit.</p>
      {hasPosition && !posDec.permit && (
        <button type="button" className="txt" disabled={posDec.granting} onClick={() => void posDec.grant()}>
          <I n="eye" /> Reveal position
        </button>
      )}
      <p className="hint">
        Exit takes your whole position plus simulated yield, minus the exit fee, back to your private balance. Exit before
        the lock ends is refused. Exit after the lock is never blocked, even if deposits are paused.
      </p>
      {done ? (
        <p className="status ok" role="status">Exit done.</p>
      ) : confirming && hasPosition && !locked ? (
        <>
          <p className="hint">Confirm exit of your whole {v.name} position.</p>
          <button
            type="button"
            className="btn primary"
            disabled={!!exitA.pending}
            onClick={() =>
              exitA.run("Confirm in your wallet…", async () => {
                const hash = await gate.exit(v.id);
                await position.refetch();
                setDone(true);
                setConfirming(false);
                return <>Out. Check your private balance in Portfolio. <TxLink hash={hash} /></>;
              })
            }
          >
            Confirm exit {v.name}
          </button>
          <button type="button" className="btn" onClick={() => setConfirming(false)}>Back</button>
        </>
      ) : (
        <button type="button" className="btn primary" disabled={!hasPosition || locked} onClick={() => setConfirming(true)}>
          {!hasPosition ? "No position to exit" : locked ? `Locked until ${when(unlockAt)}` : `Review exit ${v.name}`}
        </button>
      )}
      <ActionStatus a={exitA} />
    </>
  );
}

// --------------------------------------------------------------- portfolio

type Activity = { vaultId: number; what: "Deposit" | "Exit"; tx: string; block: bigint };

function LivePositionRow({ v, account, open }: { v: VaultTerms; account: Address; open: (id: number) => void }) {
  const [confirming, setConfirming] = useState(false);
  const exitA = useAction();
  const gate = useGateWrite(account);
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: [BigInt(v.id), account],
    query: { refetchInterval: 15_000 },
  });
  const unlock = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "unlockAt",
    args: [BigInt(v.id), account],
  });
  const lastDep = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "lastDepositAt",
    args: [BigInt(v.id), account],
  });
  const posDec = useGateDecrypt(position.data as Hex | undefined, true);
  const has = !!position.data && position.data !== ZERO_HANDLE;
  if (!has) return null;
  const unlockAt = typeof unlock.data === "bigint" ? Number(unlock.data) : 0;
  const since = typeof lastDep.data === "bigint" ? Number(lastDep.data) : 0;
  const locked = unlockAt > Math.floor(Date.now() / 1000);
  const pos = typeof posDec.value === "bigint" ? posDec.value : null;
  const worth = pos !== null && since ? exitQuote(v, pos, Math.floor(Date.now() / 1000) - since, true).payout : null;
  return (
    <div className="vc static">
      <span className="vc-top">
        <span className="vc-name">
          <button type="button" className="lnk" onClick={() => open(v.id)}>
            <b>{v.name}</b>
          </button>
          <span className="chip">On chain</span>
        </span>
        <span className="vc-apy">
          <small>{locked ? "Worth after unlock" : "Worth if you exit now"}</small>
          <b>{worth !== null ? amt(worth) : "encrypted"}</b>
        </span>
      </span>
      <span className="vc-strip">
        <span>
          Position · <b>{pos !== null ? amt(pos) : "encrypted"}</b>
          <i />
          Unlocks · <b>{locked ? when(unlockAt) : "Now"}</b>
          <i />
          Can read · <b>{v.auditor ? `You, ${v.auditor.label}` : "You"}</b>
        </span>
        <span>
          {!posDec.permit && (
            <button type="button" className="btn sm" disabled={posDec.granting} onClick={() => void posDec.grant()}>
              Reveal
            </button>
          )}{" "}
          <button
            type="button"
            className="btn sm"
            disabled={!!exitA.pending || locked}
            title={locked ? `Locked until ${when(unlockAt)}` : undefined}
            onClick={() => {
              if (!confirming) return setConfirming(true);
              void exitA.run("Confirm in your wallet…", async () => {
                const hash = await gate.exit(v.id);
                await position.refetch();
                setConfirming(false);
                return <>Out. <TxLink hash={hash} /></>;
              });
            }}
          >
            {locked ? `Locked until ${when(unlockAt)}` : confirming ? "Confirm exit" : "Exit"}
          </button>
        </span>
      </span>
      <ActionStatus a={exitA} />
    </div>
  );
}

function AuditorRead({ account }: { account: Address }) {
  const [who, setWho] = useState("");
  const [vaultId, setVaultId] = useState(0);
  const target = isAddress(who.trim()) ? (who.trim() as Address) : null;
  const position = useReadContract({
    address: GATE_ADDRESS,
    abi: GATE_ABI,
    functionName: "positionOf",
    args: target ? [BigInt(vaultId), target] : undefined,
    query: { enabled: !!target },
  });
  const dec = useGateDecrypt(position.data as Hex | undefined, !!target);
  if (account.toLowerCase() !== DEMO_AUDITOR.toLowerCase()) return null;
  return (
    <section className="card fcard" aria-label="Auditor read">
      <h3 className="ct">Auditor read</h3>
      <p className="hint">
        This wallet is the named auditor for Hestia and Ploutos. It can decrypt those positions. It cannot move them, and
        Hermes named no auditor, so nobody can read Hermes positions but their owners.
      </p>
      <div className="f">
        <label className="lbl" htmlFor="aud-who">
          Depositor address
        </label>
        <input id="aud-who" value={who} onChange={(e) => setWho(e.target.value)} placeholder="0x…" autoComplete="off" />
      </div>
      <div className="btnrow">
        {[0, 1].map((id) => (
          <button key={id} type="button" className="btn sm" aria-pressed={vaultId === id} onClick={() => setVaultId(id)}>
            {VAULTS[id].name}
          </button>
        ))}
        {!dec.permit && (
          <button type="button" className="btn sm" disabled={dec.granting} onClick={() => void dec.grant()}>
            Sign permit
          </button>
        )}
      </div>
      {target && (
        <p className="hint">
          {VAULTS[vaultId].name} position of {shortAddr(target)}:{" "}
          <b>{typeof dec.value === "bigint" ? amt(dec.value) : "decrypting…"}</b>
        </p>
      )}
    </section>
  );
}

export function LivePortfolio({ go, open, goSample }: { go: (v: "vaults") => void; open: (id: number) => void; goSample?: () => void }) {
  const { address, chainId, isConnected } = useConnection();
  const { switchChain } = useSwitchChain();
  const publicClient = usePublicClient();
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [ptab, setPtab] = useState<"active" | "past">("active");

  useEffect(() => {
    if (!address || !publicClient) return;
    let live = true;
    (async () => {
      try {
        const [deps, exits] = await Promise.all([
          publicClient.getLogs({
            address: GATE_ADDRESS,
            event: parseAbiItem("event Deposited(uint256 indexed vaultId, address indexed account)"),
            args: { account: address },
            fromBlock: GATE_DEPLOY_BLOCK,
            toBlock: "latest",
          }),
          publicClient.getLogs({
            address: GATE_ADDRESS,
            event: parseAbiItem("event Exited(uint256 indexed vaultId, address indexed account)"),
            args: { account: address },
            fromBlock: GATE_DEPLOY_BLOCK,
            toBlock: "latest",
          }),
        ]);
        const rows: Activity[] = [
          ...deps.map((l) => ({ vaultId: Number(l.args.vaultId), what: "Deposit" as const, tx: l.transactionHash, block: l.blockNumber })),
          ...exits.map((l) => ({ vaultId: Number(l.args.vaultId), what: "Exit" as const, tx: l.transactionHash, block: l.blockNumber })),
        ].sort((a, b) => Number(b.block - a.block));
        if (live) setActivity(rows);
      } catch {
        if (live) setActivity([]);
      }
    })();
    return () => {
      live = false;
    };
  }, [address, publicClient]);

  if (!isConnected || !address)
    return (
      <div className="wrap stack">
        <section className="card fcard">
          <h3 className="ct">Your on-chain positions</h3>
          <ConnectBox goSample={goSample} />
        </section>
      </div>
    );
  if (chainId !== CHAIN.id)
    return (
      <div className="wrap stack">
        <section className="card fcard">
          <p className="st warn">Your wallet is on another network. Kalyptra runs on BNB Chain testnet.</p>
          <button type="button" className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>
            Switch to BNB Chain testnet
          </button>
        </section>
      </div>
    );

  const past = (activity ?? []).filter((a) => a.what === "Exit");
  return (
    <div className="wrap stack">
      <div className="prow">
        <div className="seg small" role="group" aria-label="Positions">
          <button type="button" aria-pressed={ptab === "active"} onClick={() => setPtab("active")}>
            Active
          </button>
          <button type="button" aria-pressed={ptab === "past"} onClick={() => setPtab("past")}>
            Past
          </button>
        </div>
        <span className="hint">
          Gate <AddrLink address={GATE_ADDRESS} /> · {shortAddr(address)}
        </span>
      </div>
      {ptab === "active" ? (
        <>
          <section className="vlist" aria-label="Your vaults">
            {VAULTS.map((v) => (
              <LivePositionRow key={v.id} v={v} account={address} open={open} />
            ))}
          </section>
          <section className="card empty">
            <h3>No position yet?</h3>
            <p>Open a vault, get test USDC, shield it, deposit. Amounts stay encrypted.</p>
            <button type="button" className="btn primary sm" onClick={() => go("vaults")}>
              Browse vaults
            </button>
          </section>
          <AuditorRead account={address} />
        </>
      ) : past.length === 0 ? (
        <section className="card empty">
          <h3>No past positions</h3>
          <p>Vaults you exit show here, from on-chain events.</p>
        </section>
      ) : (
        <section className="vlist">
          {past.map((a) => (
            <div key={a.tx} className="card pastrow">
              <b>{VAULTS[a.vaultId]?.name ?? `Vault ${a.vaultId}`}</b> <span>block {String(a.block)}</span>
              <p className="yes">
                Exited. <TxLink hash={a.tx} />
              </p>
            </div>
          ))}
        </section>
      )}
      <section className="card fcard" aria-label="Activity">
        <h3 className="ct">On-chain activity</h3>
        {activity === null ? (
          <p className="hint">Reading events…</p>
        ) : activity.length === 0 ? (
          <p className="hint">Nothing yet for this wallet. Deposits and exits show here with BscScan links.</p>
        ) : (
          <div className="scroll">
            <table className="ptable">
              <thead>
                <tr>
                  <th>Vault</th>
                  <th>What</th>
                  <th>Transaction</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((a) => (
                  <tr key={a.tx}>
                    <td>{VAULTS[a.vaultId]?.name ?? `Vault ${a.vaultId}`}</td>
                    <td>{a.what}</td>
                    <td>
                      <TxLink hash={a.tx} label={`${a.tx.slice(0, 10)}…`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">Refusals that revert still leave a failed transaction on BscScan. Encrypted refusals move 0 or refund, and only you can decrypt why.</p>
      </section>
    </div>
  );
}
