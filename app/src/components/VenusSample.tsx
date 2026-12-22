// Aphrodite in the sample account: the same steps as on chain, with a made-up
// second wallet and a clock you can move. Nothing is sent anywhere.
import { useEffect, useRef, useState, type ReactNode } from "react";

import { fromBaseUnits, parseUsdcAmount } from "../lib/amount";
import { mark } from "../lib/loop";
import {
  BATCH_WAIT, SAMPLE_APY_BPS, SAMPLE_OTHER,
  advance, batchTotal, batchWait, join, leave, worth, type SampleSide, type SampleVenus,
} from "../lib/sample";
import { pct } from "../lib/vaults";
import { SealsIn } from "./SampleBar";
import { AmountField } from "./ui";

const HIDDEN = "••••••";
const u = (v: bigint) => `${fromBaseUnits(v)} U`;

export type VenusSampleProps = {
  state: SampleVenus;
  set: (s: SampleVenus) => void;
  clock: number;
  setClock: (n: number) => void;
  log: (what: string, result: string, ok: boolean) => void;
};

export function VenusSamplePanel({ state: s, set, clock, setClock, log, refused }: VenusSampleProps & { refused: ReactNode }) {
  const [tab, setTab] = useState<SampleSide>("deposit");
  const [amount, setAmount] = useState("100");
  const [out, setOut] = useState("");
  const [shown, setShown] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const reveal = (v: boolean) => {
    window.clearTimeout(timer.current);
    setShown(v);
    if (v) timer.current = window.setTimeout(() => { setShown(false); mark("reveal"); }, 30_000);
    else mark("reveal");
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const text = tab === "deposit" ? amount : out;
  const parsed = parseUsdcAmount(text);
  const w = worth(s, clock);
  const have = tab === "deposit" ? s.u : w;
  const all = fromBaseUnits(w).replace(/,/g, "");
  // The field shows cents, so "all" means all, not the rounded figure.
  const value = tab === "redeem" && text === all ? w : parsed.ok ? parsed.value : 0n;
  const over = value > have;
  const b = s.batch;
  const wait = b && b.stage === "open" ? batchWait(b, clock) : null;
  const go = () => {
    if (!parsed.ok) return;
    const next = join(s, tab, value, clock);
    if (!next) return;
    set(next);
    setNote(null);
    setOut("");
    log(tab === "deposit" ? "Join batch" : "Join withdrawal", `Joined with ${u(value)}, encrypted. Only the batch total will be public.`, true);
  };
  const step = () => {
    if (!b) return;
    if (b.stage === "claim") {
      const leaving = b.side === "redeem";
      setNote(leaving ? "Claimed. The U is back in your private balance." : "Claimed. Your share is earning at the sample rate.");
      log(leaving ? "Withdraw" : "Deposit", leaving ? `Out. ${u(b.amount)} back to your private balance.` : `In. ${u(b.amount)} is in the vault.`, true);
      if (!leaving) mark("deposit");
    }
    set(advance(s, clock));
  };
  const outSide = b?.side === "redeem";
  const at = !b ? 0 : b.stage === "open" ? 0 : b.stage === "closed" ? 1 : 2;
  return (
    <>
      {b && (
        <div className="vb" data-testid="sample-batch" data-stage={b.stage}>
          <div className="vb-h">
            <b>{outSide ? "Withdrawal" : "Deposit"}, sample batch</b>
            <ol className="vb-s" aria-label="Progress">
              {["Open", "Closed", outSide ? "Ready" : "In Venus"].map((t, i) => (
                <li key={t} className={i < at ? "past" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>{t}</li>
              ))}
            </ol>
          </div>
          <p>
            {b.stage === "open" && (wait ? <>2 wallets in: you and a made-up one. It can close in <b>{wait}</b>.</> : <>2 wallets in. Anyone can close it now.</>)}
            {b.stage === "closed" && <>Closed. Next, Zama decrypts the total only, and it goes {outSide ? "out of" : "to"} Venus.</>}
            {b.stage === "claim" && <>Settled. The public total is <b data-testid="sample-total">{u(batchTotal(b))}</b> from 2 wallets. Your part stays encrypted.</>}
          </p>
          {b.stage === "claim" && (
            <p className="hint">The made-up wallet put in {u(SAMPLE_OTHER)}. In a real batch of two, that wallet could subtract its part and learn yours.</p>
          )}
          <div className="btnrow">
            {wait ? (
              <button type="button" className="btn primary" onClick={() => setClock(clock + BATCH_WAIT)}>Skip 2 minutes</button>
            ) : (
              <button type="button" className="btn primary" onClick={step}>
                {b.stage === "open" ? "Close the batch" : b.stage === "closed" ? (outSide ? "Take it out of Venus" : "Send it to Venus") : outSide ? "Claim your money" : "Claim your share"}
              </button>
            )}
            {b.stage === "open" && (
              <button type="button" className="btn sm" onClick={() => { set(leave(s, clock)); setNote("You left the batch. The whole amount is back."); }}>Leave the batch</button>
            )}
          </div>
        </div>
      )}
      {note && <p className="status ok" role="status">{note}</p>}
      <div className="seg ptabs" role="group" aria-label="Action">
        <button type="button" aria-pressed={tab === "deposit"} onClick={() => setTab("deposit")}>Deposit</button>
        <button type="button" aria-pressed={tab === "redeem"} onClick={() => setTab("redeem")}>Withdraw</button>
      </div>
      <dl className="vbal">
        <div><dt>Private balance</dt><dd data-testid="v-cu">{shown ? u(s.u) : HIDDEN}</dd></div>
        <div><dt>In Venus, with interest</dt><dd data-testid="v-worth">{shown ? u(w) : HIDDEN}</dd></div>
      </dl>
      <div className="btnrow rv">
        <button type="button" className="btn sm" onClick={() => reveal(!shown)}>{shown ? "Hide my balances" : "Reveal my balances"}</button>
        {shown && <SealsIn />}
      </div>
      {tab === "deposit" && refused ? refused : b ? (
        <p className="hint">Finish this batch first. The sample runs one at a time.</p>
      ) : tab === "redeem" && w === 0n ? (
        <p className="hint">Nothing in Venus yet. Deposit first, and claim your share when the batch settles.</p>
      ) : (
        <>
          <AmountField id="v-amt" label="Amount" value={text} onChange={tab === "deposit" ? setAmount : setOut} token="U">
            {text !== "" && !parsed.ok && <p className="err">{parsed.error}</p>}
            {over && <p className="err">{tab === "deposit" ? "More than your private balance." : "That is more than you have in Venus."}</p>}
            {tab === "redeem" && <button type="button" className="linkish" onClick={() => setOut(all)}>Withdraw all</button>}
          </AmountField>
          <button type="button" className="btn primary" disabled={!parsed.ok || over} onClick={go}>
            {tab === "deposit" ? "Deposit privately" : "Withdraw privately"}
          </button>
          <p className="hint">Sample only. Interest runs at a fixed {pct(SAMPLE_APY_BPS)} on the sample clock.</p>
        </>
      )}
      {w > 0n && (
        <div className="clockbar">
          <span>Sample clock</span>
          <button type="button" className="btn sm" onClick={() => setClock(clock + 30 * 86_400)}>+30 days</button>
        </div>
      )}
    </>
  );
}
