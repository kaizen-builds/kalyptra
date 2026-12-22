// The Venus vault page: real interest from Venus's testnet market, with each
// wallet's amount encrypted. VenusSample.tsx is the same flow in the sample
// account, where nothing is real.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useConnection, usePublicClient, useReadContract, useReadContracts, useWriteContract } from "wagmi";
import { useDecryptPublicValues, useDecryptValues, useEncrypt, useGrantPermit, useHasPermit } from "@zama-fhe/react-sdk";
import type { Address, Hex } from "viem";

import { CHAIN } from "../lib/config";
import { fromBaseUnits, parseUsdcAmount } from "../lib/csv";
import { confirmTx, retryWhile } from "../lib/tx";
import {
  BATCHER_ABI, VENUS, VENUS_ERC20_ABI, VTOKEN_ABI, WRAPPER_ABI,
  countdown, fromAsset, sharesToU, stage, supplyApy, toAsset, uToShares, type Side, type Stage,
} from "../lib/venus";
import { SAMPLE_APY_BPS } from "../lib/sample";
import { belowMinApy, pct } from "../lib/vaults";
import { VenusSamplePanel, type VenusSampleProps } from "./VenusSample";
import { ActionStatus, AddrLink, ConnectBox, TxLink, WrongNetwork, useAction } from "./LiveGate";
import { AmountField } from "./ui";

const ZERO = `0x${"0".repeat(64)}`;
const HIDDEN = "••••••";
const PERMIT: Address[] = [VENUS.cU, VENUS.cvU];
const LOOKBACK = 8;
const u = (v: bigint) => `${fromBaseUnits(v)} U`;

function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

/** Venus's current supply rate and share price, read from the market. */
export function useVenusMarket() {
  const r = useReadContracts({
    contracts: [
      { address: VENUS.vToken, abi: VTOKEN_ABI, functionName: "supplyRatePerBlock" },
      { address: VENUS.vToken, abi: VTOKEN_ABI, functionName: "exchangeRateStored" },
    ],
    query: { refetchInterval: 60_000 },
  });
  const rate = r.data?.[0]?.result;
  const pctYear = typeof rate === "bigint" ? supplyApy(rate) : null;
  return {
    /** Basis points a year, or null until Venus answers. */
    apyBps: pctYear === null ? null : Math.round(pctYear * 100),
    apy: pctYear !== null ? `${pctYear.toFixed(2)}%` : "…",
    price: r.data?.[1]?.result as bigint | undefined,
  };
}

const CONNECT_STEPS: [string, string][] = [
  ["Connect.", "Your wallet joins BNB testnet. Nothing is signed yet."],
  ["Get private test U.", "Free. This step is public. After it, the amount is encrypted."],
  ["Join a batch.", "Venus gets one total. You claim an encrypted share that earns."],
];

type Batch = { side: Side; id: number; joiners: number; readyAt: number; total: bigint; stage: Stage };
const claimKey = (account: string, side: Side, id: number) => `lat.venus.${account.toLowerCase()}.${side}.${id}`;
const wasClaimed = (account: string, side: Side, id: number) => {
  try { return localStorage.getItem(claimKey(account, side, id)) === "1"; } catch { return false; }
};

/** The open batch on one side, plus the recent ones this wallet joined. */
function useBatches(side: Side, account: Address | undefined, now: number) {
  const address = VENUS[side];
  const cur = useReadContract({ address, abi: BATCHER_ABI, functionName: "currentBatchId", query: { refetchInterval: 6_000 } });
  const current = cur.data ? Number(cur.data) : 0;
  const ids = Array.from({ length: Math.min(LOOKBACK, current) }, (_, i) => current - i);
  const who = account ?? "0x0000000000000000000000000000000000000001";
  const reads = useReadContracts({
    contracts: ids.flatMap((id) => {
      const a = [BigInt(id)] as const;
      return [
        { address, abi: BATCHER_ABI, functionName: "batchState", args: a } as const,
        { address, abi: BATCHER_ABI, functionName: "readyAt", args: a } as const,
        { address, abi: BATCHER_ABI, functionName: "joiners", args: a } as const,
        { address, abi: BATCHER_ABI, functionName: "settledTotal", args: a } as const,
        { address, abi: BATCHER_ABI, functionName: "isIn", args: [BigInt(id), who] } as const,
      ];
    }),
    query: { enabled: current > 0, refetchInterval: 6_000 },
  });
  // When a batch closes the ids shift and the next read starts empty. Keep the
  // last answer on screen meanwhile, so rows and their messages stay put.
  const last = useRef<{ who: string; list: ({ batch: Batch; mine: boolean } | null)[] }>({ who, list: [] });
  const fresh = ids.map((id, i) => {
    const at = (k: number) => reads.data?.[i * 5 + k]?.result;
    if (at(0) === undefined) return null;
    const batch: Batch = {
      side, id,
      readyAt: Number(at(1) ?? 0),
      joiners: Number(at(2) ?? 0),
      total: BigInt((at(3) as bigint | undefined) ?? 0n),
      stage: stage(Number(at(0)), Number(at(1) ?? 0), now, account ? wasClaimed(account, side, id) : false),
    };
    return { batch, mine: !!account && at(4) === true };
  });
  if (reads.data) last.current = { who, list: fresh };
  const all = reads.data ? fresh : last.current.who === who ? last.current.list : [];
  return {
    open: all[0]?.batch ?? null,
    mine: all.filter((x) => x?.mine && x.batch.stage !== "done").map((x) => x!.batch),
    refetch: async () => { await cur.refetch(); await reads.refetch(); },
  };
}

function BatchRow({ b, account, now, onChange, onLeft }: { b: Batch; account: Address; now: number; onChange: () => Promise<void>; onLeft: (note: ReactNode) => void }) {
  const a = useAction();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const reveal = useDecryptPublicValues();
  const address = VENUS[b.side];
  const id = BigInt(b.id);
  const out = b.side === "redeem";
  const send = async (hash: Hex, note: string) => {
    await confirmTx(publicClient, hash);
    await onChange();
    return <>{note} <TxLink hash={hash} /></>;
  };
  const close = () => a.run("Closing the batch…", async () =>
    send(await writeContractAsync({ address, abi: BATCHER_ABI, functionName: "dispatchBatch" }), "Batch closed."));
  const settle = () => a.run("Zama is decrypting the batch total…", async () => {
    const from = out ? VENUS.cvU : VENUS.cU;
    const request = await publicClient!.readContract({ address, abi: BATCHER_ABI, functionName: "unwrapRequestId", args: [id] });
    const handle = await publicClient!.readContract({ address: from, abi: WRAPPER_ABI, functionName: "unwrapAmount", args: [request] });
    // The total can take a few seconds to be ready after the batch closes.
    const r = await retryWhile(() => reveal.mutateAsync([handle]), () => true, { tries: 6, waitMs: 5000 });
    const hash = await writeContractAsync({
      address, abi: BATCHER_ABI, functionName: "dispatchBatchCallback",
      args: [id, BigInt(r.clearValues[handle] as bigint), r.decryptionProof],
    });
    return send(hash, out ? "Taken out of Venus." : "Supplied to Venus.");
  });
  const finish = (what: "claim" | "quit") => a.run(what === "claim" ? "Claiming…" : "Taking it back…", async () => {
    const hash = what === "claim"
      ? await writeContractAsync({ address, abi: BATCHER_ABI, functionName: "claim", args: [id, account] })
      : await writeContractAsync({ address, abi: BATCHER_ABI, functionName: "quit", args: [id] });
    await confirmTx(publicClient, hash);
    if (b.stage === "claim" || b.stage === "canceled") {
      try { localStorage.setItem(claimKey(account, b.side, b.id), "1"); } catch { /* private mode: the row stays */ }
    }
    // The row goes away now, so its panel shows the result.
    onLeft(<>{what === "quit" ? "Back in your private balance." : out ? "Claimed. The U is in your private balance." : "Claimed. Your share is earning on Venus."} <TxLink hash={hash} /></>);
    await onChange();
    return null;
  });
  const people = `${b.joiners} ${b.joiners === 1 ? "wallet" : "wallets"}`;
  const step = b.stage === "open" || b.stage === "ready" ? 0 : b.stage === "closed" ? 1 : 2;
  const text: Record<Stage, ReactNode> = {
    open: <>Can close in <b>{countdown(b.readyAt - now)}</b>. {people} in.{b.joiners === 1 && " Alone, your amount would be the total. A second wallet hides it and closes the batch sooner."}</>,
    ready: <>{people} in. Anyone can close it now.{b.joiners === 1 && " You are alone, so closing it makes your amount public."}</>,
    closed: <>Closed with {people}. Next, Zama decrypts the total only, and it goes {out ? "out of" : "to"} Venus.</>,
    claim: <>Settled. The public total was {fromBaseUnits(b.total)} {out ? "cvU" : "cU"} from {people}. Your share is encrypted.</>,
    canceled: <>Canceled. Your full amount is waiting for you.</>,
    done: null,
  };
  const busy = !!a.pending;
  return (
    <div className="vb" data-testid={`batch-${b.side}-${b.id}`} data-stage={b.stage}>
      <div className="vb-h">
        <b>{out ? "Withdrawal" : "Deposit"}, batch {b.id}</b>
        <ol className="vb-s" aria-label="Progress">
          {["Open", "Closed", out ? "Ready" : "In Venus"].map((t, i) => (
            <li key={t} className={i < step ? "past" : i === step ? "now" : ""} aria-current={i === step ? "step" : undefined}>{t}</li>
          ))}
        </ol>
      </div>
      <p>{text[b.stage]}</p>
      <div className="btnrow">
        {b.stage === "ready" && <button type="button" className="btn primary" disabled={busy} onClick={() => void close()}>Close the batch</button>}
        {b.stage === "closed" && <button type="button" className="btn primary" disabled={busy} onClick={() => void settle()}>{out ? "Take it out of Venus" : "Send it to Venus"}</button>}
        {b.stage === "claim" && <button type="button" className="btn primary" disabled={busy} onClick={() => void finish("claim")}>{out ? "Claim your money" : "Claim your share"}</button>}
        {b.stage === "canceled" && <button type="button" className="btn primary" disabled={busy} onClick={() => void finish("quit")}>Take it back</button>}
        {(b.stage === "open" || b.stage === "ready") && <button type="button" className="btn sm" disabled={busy} onClick={() => void finish("quit")}>Leave the batch</button>}
      </div>
      <ActionStatus a={a} />
    </div>
  );
}

/** Balances for one wallet: public U, and the two encrypted ones once revealed. */
function useBalances(account: Address | undefined) {
  const reads = useReadContracts({
    contracts: [
      { address: VENUS.asset, abi: VENUS_ERC20_ABI, functionName: "balanceOf", args: [account ?? VENUS.cU] },
      { address: VENUS.cU, abi: WRAPPER_ABI, functionName: "confidentialBalanceOf", args: [account ?? VENUS.cU] },
      { address: VENUS.cvU, abi: WRAPPER_ABI, functionName: "confidentialBalanceOf", args: [account ?? VENUS.cU] },
    ],
    query: { enabled: !!account, refetchInterval: 10_000 },
  });
  const permit = useHasPermit({ contractAddresses: PERMIT });
  const grant = useGrantPermit();
  const hU = reads.data?.[1]?.result as Hex | undefined;
  const hV = reads.data?.[2]?.result as Hex | undefined;
  const wanted = [
    ...(hU && hU !== ZERO ? [{ encryptedValue: hU, contractAddress: VENUS.cU }] : []),
    ...(hV && hV !== ZERO ? [{ encryptedValue: hV, contractAddress: VENUS.cvU }] : []),
  ];
  const dec = useDecryptValues(wanted, { enabled: !!account && !!permit.data && wanted.length > 0 });
  const value = (h: Hex | undefined): bigint | null => {
    if (h === undefined) return null;
    if (h === ZERO) return 0n;
    const x = permit.data ? dec.data?.[h] : undefined;
    return typeof x === "bigint" ? x : null;
  };
  return {
    asset: reads.data?.[0]?.result as bigint | undefined,
    cU: value(hU),
    cvU: value(hV),
    hasShares: !!hV && hV !== ZERO,
    hidden: !permit.data && wanted.length > 0,
    revealing: grant.isPending,
    reveal: async () => { await grant.mutateAsync(PERMIT); await permit.refetch(); },
    refetch: async () => { await reads.refetch(); },
  };
}

/** Your minimum APY, applied to Aphrodite too. Null when the deposit may go on. */
function minApyBlock(minApy: number, apyBps: number | null, sample: boolean): string | null {
  if (minApy === 0) return null;
  if (apyBps === null) return `Reading Venus's rate. You asked for at least ${pct(minApy)}, so nothing is offered until it is known.`;
  return apyBps < minApy ? `You asked for at least ${pct(minApy)}. ${sample ? "The sample rate is" : "Venus pays"} ${(apyBps / 100).toFixed(2)}%${sample ? "" : " now"}.` : null;
}

function MinApyRefusal({ why, onRemove, onTry }: { why: string; onRemove: () => void; onTry: (why: string) => string }) {
  const [receipt, setReceipt] = useState<string | null>(null);
  return (
    <div className="egate" data-testid="minapy-refusal">
      <p><b>Refused by your minimum APY.</b> {why} Nothing was sent.</p>
      <p className="hint">This check runs in your browser before your wallet is asked for anything. It is your rule, not the vault's.</p>
      <div className="btnrow">
        <button type="button" className="btn sm" disabled={!!receipt} onClick={() => setReceipt(onTry(why))}>
          {receipt ? "Refusal receipt below" : "Try deposit anyway"}
        </button>
        <button type="button" className="btn sm" onClick={onRemove}>Remove my minimum</button>
      </div>
      {receipt && (
        <div className="result r-refused" role="status" data-testid="refusal-receipt">
          <b>Deposit refused</b>
          <p>{why}</p>
          <p className="hint">{receipt}</p>
        </div>
      )}
    </div>
  );
}

function Panel({ price, now, refused }: { price: bigint | undefined; now: number; refused: ReactNode }) {
  const { address, chainId, isConnected } = useConnection();
  const [tab, setTab] = useState<Side>("deposit");
  const [amount, setAmount] = useState("100");
  const [out, setOut] = useState("");
  const parsed = parseUsdcAmount(amount);
  const parsedOut = parseUsdcAmount(out);
  const [note, setNote] = useState<ReactNode>(null);
  const getA = useAction();
  const joinA = useAction();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const encrypt = useEncrypt();
  const bal = useBalances(isConnected ? address : undefined);
  const dep = useBatches("deposit", isConnected ? address : undefined, now);
  const red = useBatches("redeem", isConnected ? address : undefined, now);
  if (!isConnected || !address) return refused || <ConnectBox steps={CONNECT_STEPS} />;
  if (chainId !== CHAIN.id) return <WrongNetwork />;

  const refresh = async () => { await Promise.all([bal.refetch(), dep.refetch(), red.refetch()]); };
  const worth = bal.cvU !== null && price ? sharesToU(bal.cvU, price) : null;
  const tx = async (hash: Hex) => { await confirmTx(publicClient, hash); return hash; };

  const fund = () => getA.run("Getting test U…", async () => {
    if (!parsed.ok) return null;
    const need = toAsset(parsed.value);
    const read = (fn: "balanceOf" | "allowance") =>
      publicClient!.readContract({ address: VENUS.asset, abi: VENUS_ERC20_ABI, functionName: fn, args: fn === "allowance" ? [address, VENUS.cU] : [address] } as never) as Promise<bigint>;
    if ((await read("balanceOf")) < need)
      await tx(await writeContractAsync({ address: VENUS.asset, abi: VENUS_ERC20_ABI, functionName: "faucet", args: [need] }));
    if ((await read("allowance")) < need)
      await tx(await writeContractAsync({ address: VENUS.asset, abi: VENUS_ERC20_ABI, functionName: "approve", args: [VENUS.cU, need] }));
    const hash = await tx(await writeContractAsync({ address: VENUS.cU, abi: WRAPPER_ABI, functionName: "wrap", args: [address, need] }));
    await refresh();
    return <>{amount} U is now private. <TxLink hash={hash} /></>;
  });

  const join = (side: Side, value: bigint) => joinA.run("Encrypting your amount…", async () => {
    setNote(null);
    const token = side === "deposit" ? VENUS.cU : VENUS.cvU;
    const enc = await encrypt.mutateAsync({ values: [{ value, type: "euint64" }], contractAddress: token, userAddress: address });
    const hash = await tx(await writeContractAsync({
      address: token, abi: WRAPPER_ABI, functionName: "confidentialTransferAndCall",
      args: [VENUS[side], enc.encryptedValues[0] as Hex, enc.inputProof, "0x"],
    }));
    await refresh();
    return <>You're in the batch. <TxLink hash={hash} /></>;
  });

  const over = parsed.ok && bal.cU !== null && parsed.value > bal.cU;
  // The field shows cents, so "Withdraw all" means every share, not the rounded figure.
  const allText = worth !== null ? fromBaseUnits(worth).replace(/,/g, "") : "";
  const outAll = allText !== "" && out === allText;
  const outShares = !parsedOut.ok || bal.cvU === null || !price ? 0n : outAll ? bal.cvU : uToShares(parsedOut.value, price, bal.cvU);
  const outOver = !outAll && parsedOut.ok && worth !== null && parsedOut.value > worth;
  const batches = [...dep.mine, ...red.mine];
  const openHere = (tab === "deposit" ? dep : red).open;
  const alone = openHere !== null && openHere.joiners === 0;
  const busy = !!getA.pending || !!joinA.pending;
  return (
    <>
      {batches.length > 0 && (
        <section className="vbs" aria-label="Your batches">
          {batches.map((b) => <BatchRow key={`${b.side}${b.id}`} b={b} account={address} now={now} onChange={refresh} onLeft={setNote} />)}
        </section>
      )}
      {note && <p className="status ok" role="status">{note}</p>}
      <div className="seg ptabs" role="group" aria-label="Action">
        <button type="button" aria-pressed={tab === "deposit"} onClick={() => setTab("deposit")}>Deposit</button>
        <button type="button" aria-pressed={tab === "redeem"} onClick={() => setTab("redeem")}>Withdraw</button>
      </div>
      <dl className="vbal">
        <div><dt>Private balance</dt><dd data-testid="v-cu">{bal.cU !== null ? u(bal.cU) : HIDDEN}</dd></div>
        <div><dt>In Venus, with interest</dt><dd data-testid="v-worth">{worth !== null ? u(worth) : HIDDEN}</dd></div>
      </dl>
      {bal.hidden && (
        <button type="button" className="btn sm" disabled={bal.revealing} onClick={() => void bal.reveal().catch(() => undefined)}>
          {bal.revealing ? "Revealing…" : "Reveal my balances"}
        </button>
      )}
      {tab === "deposit" && refused ? refused : tab === "deposit" ? (
        <>
          <AmountField id="v-amt" label="Amount" value={amount} onChange={setAmount} token="U">
            {!parsed.ok && <p className="err">{parsed.error}</p>}
          </AmountField>
          {over || bal.cU === 0n ? (
            <>
              <button type="button" className="btn primary" disabled={busy || !parsed.ok} onClick={() => void fund()}>Get {parsed.ok ? amount : ""} private test U</button>
              <p className="hint">Free test money. Up to three wallet prompts: get it, approve it, make it private. This step shows the amount.</p>
            </>
          ) : (
            <>
              <button type="button" className="btn primary" disabled={busy || !parsed.ok || !openHere} onClick={() => parsed.ok && void join("deposit", parsed.value)}>Deposit privately</button>
              <p className="hint">
                {alone
                  ? "You'd be first in this batch. If nobody joins within 10 minutes it can close with you alone, and then your amount is public."
                  : "Your amount is encrypted before it leaves this page. Only the batch total becomes public."}
              </p>
            </>
          )}
          <ActionStatus a={getA} />
        </>
      ) : bal.cvU === null ? (
        <p className="hint">{bal.hidden ? "Reveal your balances to choose an amount." : "Reading your position…"}</p>
      ) : bal.cvU === 0n ? (
        <p className="hint">Nothing in Venus yet. Deposit first, and claim your share when the batch settles.</p>
      ) : (
        <>
          <AmountField id="v-out" label="Amount" value={out} onChange={setOut} token="U">
            {out !== "" && !parsedOut.ok && <p className="err">{parsedOut.error}</p>}
            {outOver && <p className="err">That is more than you have in Venus.</p>}
            <button type="button" className="linkish" onClick={() => setOut(allText)}>Withdraw all</button>
          </AmountField>
          <button type="button" className="btn primary" disabled={busy || !parsedOut.ok || outOver || outShares === 0n || !red.open}
            onClick={() => void join("redeem", outShares)}>
            Withdraw privately
          </button>
          <p className="hint">
            No lock. It leaves in a batch, like a deposit.{alone && " You'd be first. If nobody joins within 10 minutes it can close with you alone, and then your amount is public."}
          </p>
        </>
      )}
      <ActionStatus a={joinA} />
    </>
  );
}

export function VenusPage({ back, minApy, removeMin, sample }: { back: () => void; minApy: number; removeMin: () => void; sample?: VenusSampleProps }) {
  const m = useVenusMarket();
  const why = minApyBlock(minApy, sample ? SAMPLE_APY_BPS : m.apyBps, !!sample);
  const refused = why && (
    <MinApyRefusal why={why} onRemove={removeMin} onTry={(w) => {
      if (!sample) return `Shown here only, at ${new Date().toLocaleString()}. Nothing was sent.`;
      sample.log("Deposit", `Refused by your minimum APY. ${w} Nothing was sent.`, false);
      return "Logged in Sample Activity. Nothing was sent.";
    }} />
  );
  const now = useNow();
  const dep = useBatches("deposit", undefined, now);
  const o = dep.open;
  return (
    <div className="wrap dcols vcols">
      <div className="dmain vhead">
        <button type="button" className="btn sm" onClick={back}>Back to vaults</button>
        <div className="vpill vv"><span className="mono-g" aria-hidden="true">Αφ</span><b>{VENUS.name}</b>{sample ? <span className="chip smp">Sample</span> : <span className="chip real">Real Venus interest</span>}</div>
        <p className="dtag">Earn on Venus. Nobody can look up your share.</p>
        <div className="dbig">
          <div><span>{sample ? "Sample APY, fixed" : "Venus supply APY"}</span><b data-testid="v-apy">{sample ? pct(SAMPLE_APY_BPS) : m.apy}</b></div>
          <div><span>Lock</span><b>None</b></div>
          <div><span>Batches close in</span><b>2 to 10 <em>min</em></b></div>
        </div>
      </div>
      <aside className="panel" aria-label="Deposit and withdraw">
        {sample ? <VenusSamplePanel {...sample} refused={refused} /> : <Panel price={m.price} now={now} refused={refused} />}
      </aside>
      <div className="dmain">
        <dl className="drows">
          <div><dt>Where the money goes</dt><dd><AddrLink address={VENUS.vToken} label="Venus Core Pool, U market (testnet)" /></dd></div>
          <div><dt>{sample ? "Batch open now, on testnet" : "Batch open now"}</dt><dd>{o ? `Number ${o.id}, ${o.joiners} ${o.joiners === 1 ? "wallet" : "wallets"} in` : "…"}</dd></div>
          <div><dt>Who can deposit</dt><dd>Everyone</dd></div>
          <div><dt>Vault auditor</dt><dd>None</dd></div>
          <div><dt>Owner</dt><dd>None. Nobody can pause it or change it</dd></div>
          <div><dt>Entry fee</dt><dd>None</dd></div>
          <div><dt>Exit fee</dt><dd>None</dd></div>
        </dl>
        <section className="card vhow">
          <h2>How it stays private</h2>
          <ol>
            <li><b>You join a batch.</b> Your amount is encrypted in your browser.</li>
            <li><b>The batch closes.</b> Zama decrypts the total, never your part.</li>
            <li><b>The total goes to Venus.</b> You claim an encrypted share, and it earns.</li>
          </ol>
        </section>
        <section className="card vhow">
          <h2>What people can still see</h2>
          <ul className="bul">
            <li>That your wallet joined, when, and how many others did.</li>
            <li>The amount when you first turn U into its private form. Wait, or deposit a different amount, so the two don't match.</li>
            <li>Your amount, if you are the only wallet in a batch. In a batch of two, the other person can subtract theirs from the total and learn yours.</li>
            <li>The wallet count can be padded with empty wallets, so a busy batch is not a promise.</li>
          </ul>
          <p className="hint">
            The APY moves with borrowing on Venus's testnet. It is worked out from Venus's rate per block. Test tokens, unaudited. Contracts:{" "}
            <AddrLink address={VENUS.deposit} label="deposits" />, <AddrLink address={VENUS.redeem} label="withdrawals" />.
          </p>
        </section>
      </div>
    </div>
  );
}

/** The card in the vault list. */
export function VenusCard({ onOpen, minApy, inVault }: { onOpen: () => void; minApy: number; inVault: boolean }) {
  const { apy, apyBps } = useVenusMarket();
  return (
    <article className="vc mk">
      <div className="mk-h">
        <span className="mono-g" aria-hidden="true">Αφ</span>
        <h2>{VENUS.name}</h2>
        <span className="chip pub">Open to all</span>
      </div>
      <p className="mk-t">Real interest from Venus's testnet market.</p>
      <div className="mk-apy"><small>Venus supply APY</small><b>{apy}</b></div>
      <dl className="mk-f">
        <div><dt>Lock</dt><dd>None</dd></div>
        <div><dt>Asset</dt><dd>U (test)</dd></div>
        <div><dt>Moves in</dt><dd>Batches, 2 to 10 min</dd></div>
        <div><dt>Vault auditor</dt><dd>None</dd></div>
      </dl>
      <div className="mk-c">
        <span className="chip real">Real Venus interest</span>
        {inVault && <span className="chip">You're in</span>}
        {apyBps !== null && belowMinApy({ apyBps }, minApy) && <span className="chip warnchip">Below your minimum</span>}
      </div>
      <div className="mk-a one"><button type="button" className="btn primary" onClick={onOpen} aria-label={`Open ${VENUS.name}`}>Open vault</button></div>
    </article>
  );
}

/** Portfolio row, shown once this wallet holds a share or waits in a batch. */
export function VenusHolding({ onOpen }: { onOpen: () => void }) {
  const { address, isConnected } = useConnection();
  const me = isConnected ? address : undefined;
  const now = useNow();
  const { price } = useVenusMarket();
  const bal = useBalances(me);
  const waiting = useBatches("deposit", me, now).mine.length + useBatches("redeem", me, now).mine.length;
  const [shown, setShown] = useState(false);
  if (!me || (!bal.hasShares && waiting === 0)) return null;
  const worth = bal.cvU !== null && price ? u(sharesToU(bal.cvU, price)) : null;
  return (
    <div className="wrap">
      <section className="vc static vhold" aria-label={VENUS.name}>
        <span className="mono-g" aria-hidden="true">Αφ</span>
        <span className="n">
          <b>{VENUS.name}</b>
          <small>{waiting > 0 ? `${waiting} ${waiting === 1 ? "batch" : "batches"} waiting for you` : "Earning on Venus's testnet"}</small>
        </span>
        <b data-testid="v-hold">{shown && worth ? worth : HIDDEN}</b>
        <span className="btnrow">
          <button type="button" className="btn sm" disabled={bal.revealing} onClick={() => {
            if (!shown && bal.hidden) void bal.reveal().then(() => setShown(true)).catch(() => undefined);
            else setShown(!shown);
          }}>{shown ? "Hide" : "Reveal"}</button>
          <button type="button" className="btn sm" onClick={onOpen}>Open</button>
        </span>
      </section>
    </div>
  );
}
