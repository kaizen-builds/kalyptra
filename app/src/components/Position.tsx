// My position: hidden until revealed, and shared only with someone you choose.
// Sharing uses Zama's own access contract (ACL), so no Lattice contract is
// involved: it ends on a date, it can be taken back, and it never moves funds.
import { useState, type ReactNode } from "react";
import { useConnection, useReadContract } from "wagmi";
import { useDelegateDecryption, useDelegatedDecryptValues, useDelegationStatus, useRevokeDelegation } from "@zama-fhe/react-sdk";
import { isAddress, type Address, type Hex } from "viem";

import { fromBaseUnits } from "../lib/amount";
import { CHAIN } from "../lib/config";
import { holderFromHash, shareLink } from "../lib/route";
import { addShared, dropShared, readShared, whenTz } from "../lib/shares";
import { isNoDelegation, retryWhile } from "../lib/tx";
import { VENUS, WRAPPER_ABI, sharesToU } from "../lib/venus";
import { ActionStatus, ConnectBox, TxLink, WrongNetwork, shortAddr, useAction, useNow, useReveal } from "./Chain";
import { SamplePosition, type SampleState } from "./Sample";
import { BalanceRows, BatchRow, useBalances, useBatches, useCollected, useVenusMarket } from "./Vault";

const ZERO = `0x${"0".repeat(64)}`;
const DAYS = [1, 7, 30] as const;

export function Head({ title, sub }: { title: string; sub: string }) {
  return (
    <section className="phead">
      <div className="wrap"><div className="phead-top"><h1>{title}</h1></div><p>{sub}</p></div>
    </section>
  );
}

/** One person who was given access, with what Zama's contract says about it now. */
function SharedRow({ me, who, now, onGone }: { me: Address; who: Address; now: number; onGone: () => void }) {
  const status = useDelegationStatus({ contractAddress: VENUS.cvU, delegatorAddress: me, delegateAddress: who });
  const revoke = useRevokeDelegation(VENUS.cvU);
  const a = useAction();
  const [copied, setCopied] = useState(false);
  const ends = Number(status.data?.expiryTimestamp ?? 0);
  const active = !!status.data?.isActive && ends > now;
  return (
    <li data-testid="shared-row">
      <div className="who-l">
        <b title={who}>{shortAddr(who)}</b>
        <span data-testid="share-state">
          {status.isLoading ? "Checking…" : status.isError ? "Could not check. Reload to try again" : active ? `Can read until ${whenTz(ends)}` : ends > 0 ? `Ended ${whenTz(ends)}` : "Taken back"}
        </span>
      </div>
      <div className="btnrow">
        {active ? (
          <>
            <button type="button" className="btn sm" onClick={() => {
              void navigator.clipboard?.writeText(shareLink(window.location, me)).then(() => setCopied(true)).catch(() => undefined);
            }}>{copied ? "Copied" : "Copy link for them"}</button>
            <button type="button" className="btn sm" disabled={!!a.pending} onClick={() => void a.run("Taking it back…", async () => {
              const r = await retryWhile(() => revoke.mutateAsync({ delegateAddress: who }), isNoDelegation);
              await status.refetch();
              return <>Taken back. Their next read is refused. <TxLink hash={r.txHash} /></>;
            })}>Take it back</button>
          </>
        ) : !status.isLoading && <button type="button" className="linkish" onClick={onGone}>Remove from this list</button>}
      </div>
      <ActionStatus a={a} />
    </li>
  );
}

function Share({ me, now }: { me: Address; now: number }) {
  const [text, setText] = useState("");
  const [days, setDays] = useState<(typeof DAYS)[number]>(7);
  const [list, setList] = useState(() => readShared(localStorage, me));
  const grant = useDelegateDecryption(VENUS.cvU);
  const a = useAction();
  const typed = text.trim();
  const who = isAddress(typed) ? (typed as Address) : undefined;
  const self = !!who && who.toLowerCase() === me.toLowerCase();
  return (
    <section className="card priv" aria-label="Share my position" data-testid="share">
      <h2>Let someone see it</h2>
      <p className="hint">An accountant, an auditor, a partner. They can read your position until the day you pick. They can never move it.</p>
      <div className="f">
        <label className="lbl" htmlFor="share-who">Their wallet address</label>
        <input id="share-who" value={text} onChange={(e) => setText(e.target.value)} placeholder="0x…" autoComplete="off" />
        {typed !== "" && !who && <p className="err">That is not a wallet address.</p>}
        {self && <p className="err">That is your own wallet. You can already read it.</p>}
      </div>
      <div className="btnrow" role="group" aria-label="For how long">
        {DAYS.map((d) => <button key={d} type="button" className="btn sm" aria-pressed={days === d} onClick={() => setDays(d)}>{d === 1 ? "1 day" : `${d} days`}</button>)}
      </div>
      <p className="hint" data-testid="share-ends">Ends {whenTz(now + days * 86_400)}.</p>
      <button type="button" className="btn primary" disabled={!who || self || !!a.pending} onClick={() => void a.run("Sharing…", async () => {
        const until = new Date(Date.now() + days * 86_400_000);
        const r = await grant.mutateAsync({ delegateAddress: who!, expirationDate: until });
        setList(addShared(localStorage, me, who!));
        setText("");
        return <>Shared until {whenTz(until.getTime() / 1000)}. <TxLink hash={r.txHash} /></>;
      })}>Share my position</button>
      <ActionStatus a={a} />
      {list.length > 0 && (
        <ul className="who">
          {list.map((x) => <SharedRow key={x} me={me} now={now} who={x as Address} onGone={() => setList(dropShared(localStorage, me, x))} />)}
        </ul>
      )}
      <p className="hint">Sharing covers your share in this vault, past amounts included. Taking it back stops new reads. It can't undo what they already saw. That you shared, and with whom, is public.</p>
    </section>
  );
}

/** The other side: read a position someone shared with this wallet. */
function SharedWithMe({ me, now, price }: { me: Address; now: number; price: bigint | undefined }) {
  const from = holderFromHash(window.location.hash);
  const [text, setText] = useState(from ?? "");
  const typed = text.trim();
  const holder = isAddress(typed) ? (typed as Address) : undefined;
  const position = useReadContract({
    address: VENUS.cvU, abi: WRAPPER_ABI, functionName: "confidentialBalanceOf", args: holder ? [holder] : undefined,
    query: { enabled: !!holder },
  });
  const access = useDelegationStatus({ contractAddress: VENUS.cvU, delegatorAddress: holder, delegateAddress: me });
  const ends = holder && access.data ? Number(access.data.expiryTimestamp) : 0;
  const read = useDelegatedDecryptValues();
  const a = useAction();
  const go = () => a.run("Asking Zama…", async () => {
    const h = (await position.refetch()).data as Hex | undefined;
    if (!h) throw new Error("Could not read that wallet's position. Try again.");
    if (h === ZERO) return `${shortAddr(holder!)} has nothing in the vault.`;
    const out = await retryWhile(
      () => read.mutateAsync({ encryptedInputs: [{ encryptedValue: h, contractAddress: VENUS.cvU }], delegatorAddress: holder! }),
      isNoDelegation, { tries: 3 },
    ).catch((e: unknown) => {
      if (isNoDelegation(e)) throw new Error(`Refused. ${shortAddr(holder!)} has not shared with this wallet, or took it back. Shared in the last minute? Try again shortly.`);
      if (/expired/i.test(String((e as Error)?.message ?? e))) throw new Error(`Refused. What ${shortAddr(holder!)} shared has ended.`);
      throw e;
    });
    const v = BigInt(out[h] as bigint);
    return <>{shortAddr(holder!)} has <b data-testid="shared-value">{price ? `${fromBaseUnits(sharesToU(v, price))} U` : `${fromBaseUnits(v)} vault shares (cvU)`}</b> in the vault.</>;
  });
  return (
    <details className="card priv shared" open={!!from}>
      <summary><h2>Shared with me</h2></summary>
      <div className="f">
        <label className="lbl" htmlFor="shared-who">Whose position</label>
        <input id="shared-who" value={text} onChange={(e) => setText(e.target.value)} placeholder="0x…" autoComplete="off" />
      </div>
      <button type="button" className="btn" disabled={!holder || !!a.pending} onClick={() => void go()}>Read it</button>
      {ends > 0 && <p className="hint" data-testid="reader-ends">{ends > now ? `Shared with you until ${whenTz(ends)}.` : `This ended ${whenTz(ends)}.`}</p>}
      <ActionStatus a={a} />
    </details>
  );
}

const READER_STEPS: [string, string][] = [
  ["Connect.", "Use the wallet you deposited with, or the one a position was shared with."],
  ["Press Reveal.", "You sign a message, for free. Only you can read the amount."],
  ["Share it if you want.", "With one address, for a set time. You can take it back."],
];

function Live({ goVault }: { goVault: () => void }) {
  const { address, chainId, isConnected } = useConnection();
  const me = isConnected ? address : undefined;
  const now = useNow();
  const { price, apy } = useVenusMarket();
  const bal = useBalances(me);
  const dep = useBatches("deposit", me, now);
  const red = useBatches("redeem", me, now);
  const refresh = async () => { await Promise.all([bal.refetch(), dep.refetch(), red.refetch()]); };
  useCollected(me, bal.canRead, [...dep.mine, ...red.mine], refresh);
  const [shown, setShown] = useReveal();
  const [note, setNote] = useState<ReactNode>(null);
  if (!me) return <div className="wrap one"><section className="card priv"><ConnectBox steps={READER_STEPS} /></section></div>;
  if (chainId !== CHAIN.id) return <div className="wrap one"><section className="card priv"><WrongNetwork /></section></div>;
  const batches = [...dep.mine, ...red.mine];
  return (
    <div className="wrap two">
      <div className="stack">
        {batches.length > 0 && (
          <section className="vbs" aria-label="In progress">
            {batches.map((b) => <BatchRow key={`${b.side}${b.id}`} b={b} account={me} now={now} onChange={refresh} onLeft={setNote} />)}
          </section>
        )}
        {note && <p className="status ok" role="status">{note}</p>}
        <section className="card priv" aria-label="My position">
          <h2>In the vault</h2>
          <BalanceRows bal={bal} price={price} shown={shown} setShown={setShown} />
          <p className="hint">{bal.hasShares ? `Earning Venus's rate, ${apy} a year right now.` : "Nothing in the vault yet."}</p>
          <button type="button" className="btn" onClick={goVault}>{bal.hasShares ? "Deposit or withdraw" : "Make a deposit"}</button>
        </section>
      </div>
      <div className="stack">
        <Share key={me} me={me} now={now} />
        <SharedWithMe me={me} now={now} price={price} />
      </div>
    </div>
  );
}

export function PositionPage({ sample, goVault }: { sample?: SampleState; goVault: () => void }) {
  const { isConnected } = useConnection();
  const from = holderFromHash(window.location.hash);
  return (
    <>
      <Head title="My position" sub="Hidden from everyone. You decide who else may look." />
      {from && !sample && !isConnected && (
        <div className="wrap linkfor"><p className="status" role="status"><span>This link is for reading the position of <b title={from}>{shortAddr(from)}</b>. Connect the wallet they shared it with.</span></p></div>
      )}
      {sample ? <SamplePosition s={sample} goVault={goVault} /> : <Live goVault={goVault} />}
    </>
  );
}
