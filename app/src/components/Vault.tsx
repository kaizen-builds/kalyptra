// The vault: one private vault on top of Venus's own testnet market. Wallets
// deposit encrypted amounts, deposits go to Venus together as one public total,
// and each wallet holds an encrypted share that earns Venus's rate.
// Sample.tsx is the same flow in the sample account, where nothing is real.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useConnection, usePublicClient, useReadContract, useReadContracts, useWriteContract } from "wagmi";
import { useDecryptPublicValues, useDecryptValues, useEncrypt, useGrantPermit, useHasPermit } from "@zama-fhe/react-sdk";
import { parseEventLogs, type Address, type Hex } from "viem";

import { fromBaseUnits, parseAmount } from "../lib/amount";
import { CHAIN } from "../lib/config";
import { confirmTx, retryWhile } from "../lib/tx";
import {
  BATCHER_ABI, U_ABI, VENUS, VTOKEN_ABI, WRAPPER_ABI,
  PLAIN_LINE, PLAIN_LINK_LINE, TOKEN_LINE, WAIT_LINE, WITHDRAW_LINE, countdown, sharesToU, stage, supplyApy, toAsset, uToShares, type Side, type Stage,
} from "../lib/venus";
import { rateBps } from "../lib/sample";
import { ActionStatus, AddrLink, ConnectBox, HIDDEN, SealsIn, SmallGroup, TxLink, WrongNetwork, useAction, useNow, useReveal } from "./Chain";
import { SamplePanel, type SampleState } from "./Sample";
import { AmountField } from "./ui";

const ZERO = `0x${"0".repeat(64)}`;
// One signature covers the two private balances, and what is left to collect.
const PERMIT: Address[] = [VENUS.cU, VENUS.cvU, VENUS.deposit, VENUS.redeem];
const LOOKBACK = 8;
const u = (v: bigint) => `${fromBaseUnits(v)} U`;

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

type Batch = { side: Side; id: number; joiners: number; readyAt: number; total: bigint; stage: Stage };
const claimKey = (account: string, side: Side, id: number) => `lat.venus.${account.toLowerCase()}.${side}.${id}`;
const wasClaimed = (account: string, side: Side, id: number) => {
  try { return localStorage.getItem(claimKey(account, side, id)) === "1"; } catch { return false; }
};
const markClaimed = (account: string, side: Side, id: number) => {
  try { localStorage.setItem(claimKey(account, side, id), "1"); } catch { /* private mode: the row stays */ }
};

/** The open batch on one side, plus the recent ones this wallet joined. */
export function useBatches(side: Side, account: Address | undefined, now: number) {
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

export function BatchRow({ b, account, now, onChange, onLeft }: { b: Batch; account: Address; now: number; onChange: () => Promise<void>; onLeft: (note: ReactNode) => void }) {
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
  const close = () => a.run("Starting…", async () =>
    send(await writeContractAsync({ address, abi: BATCHER_ABI, functionName: "dispatchBatch" }), "Started. One more step."));
  const settle = () => a.run("Zama is decrypting the total…", async () => {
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
      markClaimed(account, b.side, b.id);
    }
    // The row goes away now, so its panel shows the result.
    onLeft(<>{what === "quit" ? (out ? "Back in the vault." : "Back in your private U (cU).") : out ? "Done. It is back as private U (cU), with interest." : "Done. Your private share is earning on Venus."} <TxLink hash={hash} /></>);
    await onChange();
    return null;
  });
  const people = `${b.joiners} ${b.joiners === 1 ? "wallet" : "wallets"}`;
  const step = b.stage === "open" || b.stage === "ready" ? 0 : b.stage === "closed" ? 1 : 2;
  const text: Record<Stage, ReactNode> = {
    open: <>Waiting <b>{countdown(b.readyAt - now)}</b> for other {out ? "withdrawals" : "deposits"}, so the amounts mix. {people} in.{b.joiners === 1 && " If you are still alone at the end, your amount would be public. You can leave before that."}</>,
    ready: <>{people} in, ready to go.{b.joiners === 1 && " You are alone, so sending it now makes your amount public."}{b.joiners === 2 && " With only two, the other wallet can work out your amount. With a third in, no single wallet can."}</>,
    closed: <>One more step. Zama decrypts the total only, and it goes {out ? "out of" : "to"} Venus.</>,
    claim: <>Done. The public total was {fromBaseUnits(b.total)} {out ? "vault shares" : "U"} from {people}. Your part is still private.</>,
    canceled: <>Canceled. Your full amount is waiting for you.</>,
    done: null,
  };
  const busy = !!a.pending;
  return (
    <div className="vb" data-testid={`batch-${b.side}-${b.id}`} data-stage={b.stage}>
      <div className="vb-h">
        <b>Your {out ? "withdrawal" : "deposit"}</b>
        <ol className="vb-s" aria-label="Progress">
          {["Waiting", "Moving", out ? "Ready" : "In Venus"].map((t, i) => (
            <li key={t} className={i < step ? "past" : i === step ? "now" : ""} aria-current={i === step ? "step" : undefined}>{t}</li>
          ))}
        </ol>
      </div>
      <p>{text[b.stage]}</p>
      <div className="btnrow">
        {b.stage === "ready" && <button type="button" className="btn primary" disabled={busy} onClick={() => void close()}>{out ? "Start the withdrawal" : "Send it to Venus"}</button>}
        {b.stage === "closed" && <button type="button" className="btn primary" disabled={busy} onClick={() => void settle()}>{out ? "Take it out of Venus" : "Finish the deposit"}</button>}
        {b.stage === "claim" && <button type="button" className="btn primary" disabled={busy} onClick={() => void finish("claim")}>{out ? "Get my private U" : "Get my private share"}</button>}
        {b.stage === "canceled" && <button type="button" className="btn primary" disabled={busy} onClick={() => void finish("quit")}>Take it back</button>}
        {(b.stage === "open" || b.stage === "ready") && <button type="button" className="btn sm" disabled={busy} onClick={() => void finish("quit")}>Leave</button>}
      </div>
      <ActionStatus a={a} />
    </div>
  );
}

/** Collected in another browser? The contract leaves an encrypted zero behind, which
 *  only this wallet can read. After a Reveal, those rows go away by themselves. */
export function useCollected(account: Address | undefined, canRead: boolean, rows: Batch[], refetch: () => Promise<void>) {
  const waiting = account ? rows.filter((b) => b.stage === "claim") : [];
  const reads = useReadContracts({
    contracts: waiting.map((b) => ({ address: VENUS[b.side], abi: BATCHER_ABI, functionName: "deposits", args: [BigInt(b.id), account!] }) as const),
    query: { enabled: waiting.length > 0 },
  });
  const left = waiting.flatMap((b, i) => {
    const h = reads.data?.[i]?.result as Hex | undefined;
    return h && h !== ZERO ? [{ b, encryptedValue: h, contractAddress: VENUS[b.side] }] : [];
  });
  const dec = useDecryptValues(left.map(({ encryptedValue, contractAddress }) => ({ encryptedValue, contractAddress })), { enabled: canRead && left.length > 0 });
  const empty = left.filter((x) => dec.data?.[x.encryptedValue] === 0n).map((x) => `${x.b.side}.${x.b.id}`).join();
  useEffect(() => {
    if (!account || !empty) return;
    for (const k of empty.split(",")) { const [side, id] = k.split("."); markClaimed(account, side as Side, Number(id)); }
    void refetch();
  }, [account, empty]);
}

/** Balances for one wallet: public U, and the two encrypted ones once revealed. */
export function useBalances(account: Address | undefined) {
  const reads = useReadContracts({
    contracts: [
      { address: VENUS.asset, abi: U_ABI, functionName: "balanceOf", args: [account ?? VENUS.cU] },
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
    canRead: !!permit.data,
    revealing: grant.isPending,
    reveal: async () => { await grant.mutateAsync(PERMIT); await permit.refetch(); },
    refetch: async () => { await reads.refetch(); },
  };
}

type Balances = ReturnType<typeof useBalances>;

/** Two private amounts and one button. Hidden again after 30 seconds. */
export function BalanceRows({ bal, price, shown, setShown }: { bal: Balances; price: bigint | undefined; shown: boolean; setShown: (v: boolean) => void }) {
  const a = useAction();
  const worth = bal.cvU !== null && price ? sharesToU(bal.cvU, price) : null;
  const show = (v: bigint | null) => (!shown ? HIDDEN : v === null ? "Decrypting…" : u(v));
  return (
    <>
      <dl className="vbal">
        <div><dt>In Venus, with interest</dt><dd data-testid="v-worth">{show(worth)}</dd></div>
        <div><dt>Private U (cU)</dt><dd data-testid="v-cu">{show(bal.cU)}</dd></div>
      </dl>
      <div className="btnrow rv">
        <button type="button" className="btn sm" disabled={!!a.pending} onClick={() => {
          if (shown) return setShown(false);
          void a.run("Sign in your wallet to read your own amounts…", async () => {
            if (bal.hidden) await bal.reveal();
            setShown(true);
            return null;
          });
        }}>{shown ? "Hide" : "Reveal"}</button>
        {shown && <SealsIn />}
      </div>
      <ActionStatus a={a} />
    </>
  );
}

const plainKey = (account: string) => `lat.plain.${account.toLowerCase()}`;
const plainPending = (account: string): Hex | null => {
  try { return localStorage.getItem(plainKey(account)) as Hex | null; } catch { return null; }
};
const savePlain = (account: string, id: Hex | null) => {
  try { if (id) localStorage.setItem(plainKey(account), id); else localStorage.removeItem(plainKey(account)); } catch { /* private mode */ }
};

/** Private U (cU) back into plain U, in two transactions. If the second one never
 *  happened, the request is remembered here and can be finished later. */
export function PlainU({ bal, me, refresh }: { bal: Balances; me: Address; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Hex | null>(() => plainPending(me));
  const a = useAction();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const encrypt = useEncrypt();
  const reveal = useDecryptPublicValues();
  // The panel scrolls inside itself, so bring the button and the warning into view.
  const box = useRef<HTMLDivElement>(null);
  const ready = open && bal.cU !== null;
  useEffect(() => { if (ready) box.current?.scrollIntoView({ block: "center" }); }, [ready]);
  const parsed = parseAmount(text);
  // The field shows cents, so "all" means all, not the rounded figure.
  const all = bal.cU !== null ? fromBaseUnits(bal.cU).replace(/,/g, "") : "";
  const value = all !== "" && text === all ? bal.cU! : parsed.ok ? parsed.value : 0n;
  const over = bal.cU !== null && value > bal.cU;
  const keep = (id: Hex | null) => { savePlain(me, id); setPending(id); };

  const finish = async (id: Hex, say: (s: string) => void) => {
    const to = await publicClient!.readContract({ address: VENUS.cU, abi: WRAPPER_ABI, functionName: "unwrapRequester", args: [id] });
    if (/^0x0+$/.test(to)) { // someone already finished it
      keep(null);
      await refresh();
      return <>Already done. It is plain U in your wallet.</>;
    }
    say("Zama is opening the amount…");
    const r = await retryWhile(() => reveal.mutateAsync([id]), () => true, { tries: 6, waitMs: 5000 });
    const clear = BigInt(r.clearValues[id] as bigint);
    say("2 of 2: getting your plain U…");
    const hash = await writeContractAsync({ address: VENUS.cU, abi: WRAPPER_ABI, functionName: "finalizeUnwrap", args: [id, clear, r.decryptionProof] });
    await confirmTx(publicClient, hash);
    keep(null);
    setText("");
    await refresh();
    return <>Done. {u(clear)} is plain U in your wallet. <TxLink hash={hash} /></>;
  };
  const start = () => a.run("Encrypting your request…", async (say) => {
    const enc = await encrypt.mutateAsync({ values: [{ value, type: "euint64" }], contractAddress: VENUS.cU, userAddress: me });
    say("1 of 2: asking to turn it back…");
    const hash = await writeContractAsync({
      address: VENUS.cU, abi: WRAPPER_ABI, functionName: "unwrap",
      args: [me, me, enc.encryptedValues[0] as Hex, enc.inputProof],
    });
    const receipt = await confirmTx(publicClient, hash);
    const id = parseEventLogs({ abi: WRAPPER_ABI, eventName: "UnwrapRequested", logs: receipt.logs })[0]!.args.unwrapRequestId;
    keep(id);
    return finish(id, say);
  });

  return (
    <div className="plain" data-testid="plain-u" ref={box}>
      {pending && !a.pending ? (
        <>
          <p className="hint">You started turning private U into plain U. One step is left.</p>
          <button type="button" className="btn primary" onClick={() => void a.run("Finishing…", (say) => finish(pending, say))}>Finish and get my plain U</button>
        </>
      ) : !open ? (
        <button type="button" className="linkish" onClick={() => setOpen(true)}>Turn private U into plain U</button>
      ) : bal.cU === null ? (
        <p className="hint">{bal.hidden ? "Press Reveal first, so you can choose an amount." : "Reading your private U…"}</p>
      ) : bal.cU === 0n && !a.pending ? (
        <p className="hint">You have no private U to turn back.</p>
      ) : (
        <>
          <AmountField id="v-plain" label="Turn into plain U" value={text} onChange={setText} token="U">
            {text !== "" && !parsed.ok && <p className="err">{parsed.error}</p>}
            {over && <p className="err">More than your private U.</p>}
            <button type="button" className="linkish" onClick={() => setText(all)}>All of it</button>
          </AmountField>
          <button type="button" className="btn primary" disabled={!!a.pending || !parsed.ok || value === 0n || over} onClick={() => void start()}>Turn into plain U</button>
          <p className="hint">{PLAIN_LINE} {PLAIN_LINK_LINE}</p>
        </>
      )}
      <ActionStatus a={a} />
    </div>
  );
}

function Panel({ price, now }: { price: bigint | undefined; now: number }) {
  const { address, chainId, isConnected } = useConnection();
  const me = isConnected ? address : undefined;
  const [tab, setTab] = useState<Side>("deposit");
  const [amount, setAmount] = useState("100");
  const [out, setOut] = useState("");
  const parsed = parseAmount(amount);
  const parsedOut = parseAmount(out);
  const [note, setNote] = useState<ReactNode>(null);
  const [shown, setShown] = useReveal();
  const getA = useAction();
  const joinA = useAction();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const encrypt = useEncrypt();
  const bal = useBalances(me);
  const dep = useBatches("deposit", me, now);
  const red = useBatches("redeem", me, now);
  const refresh = async () => { await Promise.all([bal.refetch(), dep.refetch(), red.refetch()]); };
  useCollected(me, bal.canRead, [...dep.mine, ...red.mine], refresh);
  if (!me) return <ConnectBox />;
  if (chainId !== CHAIN.id) return <WrongNetwork />;

  const worth = bal.cvU !== null && price ? sharesToU(bal.cvU, price) : null;
  const tx = async (hash: Hex) => { await confirmTx(publicClient, hash); return hash; };

  const fund = () => getA.run("Checking what you have…", async (say) => {
    if (!parsed.ok) return null;
    const need = toAsset(parsed.value);
    const read = (fn: "balanceOf" | "allowance") =>
      publicClient!.readContract({ address: VENUS.asset, abi: U_ABI, functionName: fn, args: fn === "allowance" ? [me, VENUS.cU] : [me] } as never) as Promise<bigint>;
    if ((await read("balanceOf")) < need) {
      say("1 of 3: getting free test U…");
      await tx(await writeContractAsync({ address: VENUS.asset, abi: U_ABI, functionName: "faucet", args: [need] }));
    }
    if ((await read("allowance")) < need) {
      say("2 of 3: approving it…");
      await tx(await writeContractAsync({ address: VENUS.asset, abi: U_ABI, functionName: "approve", args: [VENUS.cU, need] }));
    }
    say("3 of 3: making it private…");
    const hash = await tx(await writeContractAsync({ address: VENUS.cU, abi: WRAPPER_ABI, functionName: "wrap", args: [me, need] }));
    await refresh();
    return <>{amount} U is now private. <TxLink hash={hash} /></>;
  });

  const join = (side: Side, value: bigint) => joinA.run("Encrypting your amount…", async (say) => {
    setNote(null);
    const token = side === "deposit" ? VENUS.cU : VENUS.cvU;
    const enc = await encrypt.mutateAsync({ values: [{ value, type: "euint64" }], contractAddress: token, userAddress: me });
    say(side === "deposit" ? "Depositing…" : "Asking to withdraw…");
    const hash = await tx(await writeContractAsync({
      address: token, abi: WRAPPER_ABI, functionName: "confidentialTransferAndCall",
      args: [VENUS[side], enc.encryptedValues[0] as Hex, enc.inputProof, "0x"],
    }));
    await refresh();
    return <>Sent, with the amount encrypted. <TxLink hash={hash} /></>;
  });

  const over = parsed.ok && bal.cU !== null && parsed.value > bal.cU;
  // The field shows cents, so "Withdraw all" means every share, not the rounded figure.
  const allText = worth !== null ? fromBaseUnits(worth).replace(/,/g, "") : "";
  const outAll = allText !== "" && out === allText;
  const outShares = !parsedOut.ok || bal.cvU === null || !price ? 0n : outAll ? bal.cvU : uToShares(parsedOut.value, price, bal.cvU);
  const outOver = !outAll && parsedOut.ok && worth !== null && parsedOut.value > worth;
  const batches = [...dep.mine, ...red.mine];
  const openHere = (tab === "deposit" ? dep : red).open;
  const busy = !!getA.pending || !!joinA.pending;
  return (
    <>
      {batches.length > 0 && (
        <section className="vbs" aria-label="In progress">
          {batches.map((b) => <BatchRow key={`${b.side}${b.id}`} b={b} account={me} now={now} onChange={refresh} onLeft={setNote} />)}
        </section>
      )}
      {note && <p className="status ok" role="status">{note}</p>}
      <div className="seg ptabs" role="group" aria-label="Action">
        <button type="button" aria-pressed={tab === "deposit"} onClick={() => setTab("deposit")}>Deposit</button>
        <button type="button" aria-pressed={tab === "redeem"} onClick={() => setTab("redeem")}>Withdraw</button>
      </div>
      {tab === "deposit" ? (
        <>
          <AmountField id="v-amt" label="Amount" value={amount} onChange={setAmount} token="U">
            {!parsed.ok && <p className="err">{parsed.error}</p>}
          </AmountField>
          {over || bal.cU === 0n ? (
            <>
              <button type="button" className="btn primary" disabled={busy || !parsed.ok} onClick={() => void fund()}>Get {parsed.ok ? amount : ""} private test U</button>
              <p className="hint">Free test money. Your wallet asks up to three times: get it, approve it, make it private. This step shows the amount. Private U is called cU in your wallet.</p>
            </>
          ) : (
            <>
              <button type="button" className="btn primary" disabled={busy || !parsed.ok || !openHere} onClick={() => parsed.ok && void join("deposit", parsed.value)}>Deposit privately</button>
              <p className="hint">
                Your amount is encrypted before it leaves this page. Only the total of all deposits becomes public. {WAIT_LINE}
                {bal.hidden && " Not sure you have enough? Reveal your balance first."}
              </p>
              <SmallGroup joiners={openHere?.joiners} />
            </>
          )}
        </>
      ) : bal.cvU === null ? (
        <p className="hint">{bal.hidden ? "Press Reveal first, so you can choose an amount." : "Reading your position…"}</p>
      ) : bal.cvU === 0n ? (
        <p className="hint">Nothing in Venus yet. Deposit first, then get your private share.</p>
      ) : (
        <>
          <AmountField id="v-out" label="Amount" value={out} onChange={setOut} token="U">
            {out !== "" && !parsedOut.ok && <p className="err">{parsedOut.error}</p>}
            {outOver && <p className="err">That is more than you have in Venus.</p>}
            <button type="button" className="linkish" onClick={() => setOut(allText)}>Withdraw all</button>
          </AmountField>
          <button type="button" className="btn primary" disabled={busy || !parsedOut.ok || outOver || outShares === 0n || !red.open} onClick={() => void join("redeem", outShares)}>
            Withdraw privately
          </button>
          <p className="hint">{WITHDRAW_LINE}</p>
          <SmallGroup joiners={openHere?.joiners} />
        </>
      )}
      <ActionStatus a={getA} />
      <ActionStatus a={joinA} />
      <BalanceRows bal={bal} price={price} shown={shown} setShown={setShown} />
      <PlainU key={me} bal={bal} me={me} refresh={refresh} />
    </>
  );
}

/** What is sealed and what is not, shown before anyone deposits. */
export function StaysPrivate() {
  return (
    <section className="card priv" aria-label="What stays private" data-testid="private">
      <h2>What stays private</h2>
      <div className="priv-2">
        <div className="sealed">
          <b>Encrypted by Zama</b>
          <ul>
            <li>How much you deposit</li>
            <li>What your position is worth</li>
            <li>How much you withdraw</li>
          </ul>
        </div>
        <div>
          <b>Public on BNB Chain</b>
          <ul>
            <li>Your wallet, the vault and the time</li>
            <li>The total of each group of deposits</li>
            <li>What you turn into private money first</li>
          </ul>
        </div>
      </div>
      <p className="hint">Deposit alone, and the total is your amount. With two people, each can work out the other's.</p>
    </section>
  );
}

export function VaultPage({ sample }: { sample?: SampleState }) {
  const m = useVenusMarket();
  const now = useNow();
  const open = useBatches("deposit", undefined, now).open;
  return (
    <div className="wrap dcols vcols">
      <div className="dmain vhead">
        <h1 className="vh1">Earn on Venus without showing how much you hold.</h1>
        <div className="dbig">
          <div><span>{sample && sample.state.bps === null ? "Sample rate" : "Venus pays now"}</span><b data-testid="v-apy">{sample ? `${(rateBps(sample.state) / 100).toFixed(2)}%` : m.apy}</b></div>
          <div><span>Lock</span><b>None</b></div>
          <div><span>Time to deposit</span><b>2 to 10 <em>min</em></b></div>
        </div>
        <p className="hint" data-testid="token-line">{TOKEN_LINE}</p>
      </div>
      <aside className="panel" aria-label="Deposit and withdraw">
        {sample ? <SamplePanel s={sample} /> : <Panel price={m.price} now={now} />}
      </aside>
      <div className="dmain">
        <section className="card vhow">
          <h2>How it works</h2>
          <ol>
            <li><b>You deposit.</b> Your amount is encrypted in your browser.</li>
            <li><b>Deposits go together.</b> Zama decrypts only their total, and that goes to Venus.</li>
            <li><b>You earn.</b> You hold a private share, and Venus pays it interest.</li>
          </ol>
        </section>
        <StaysPrivate />
        <dl className="drows vfacts">
          <div><dt>Token</dt><dd><AddrLink address={VENUS.asset} label="U, United Stables" /></dd></div>
          <div><dt>Where the money goes</dt><dd><AddrLink address={VENUS.vToken} label="Venus's U market, testnet" /></dd></div>
          <div><dt>Next group</dt><dd>{open ? `${open.joiners} ${open.joiners === 1 ? "wallet" : "wallets"} in` : "…"}</dd></div>
          <div><dt>Fees</dt><dd>None</dd></div>
          <div><dt>Owner</dt><dd>None. Nobody can pause or change it</dd></div>
          <div><dt>Audit</dt><dd>None yet. Test money only</dd></div>
        </dl>
      </div>
    </div>
  );
}
