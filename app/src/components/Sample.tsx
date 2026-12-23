// The sample account: the same steps as on chain, with a made-up second wallet
// and a clock you can move. Nothing is sent anywhere.
import { useEffect, useState } from "react";

import { fromBaseUnits, parseAmount } from "../lib/amount";
import { mark } from "../lib/loop";
import { SAMPLE_KEY } from "../lib/mode";
import {
  BATCH_WAIT, SAMPLE_OTHER,
  advance, batchTotal, batchWait, join, leave, packVenus, rateBps, unpackVenus, withRate, worth, type SampleSide, type SampleVenus,
} from "../lib/sample";
import { whenTz } from "../lib/shares";
import { WAIT_LINE, WITHDRAW_LINE } from "../lib/venus";
import { HIDDEN, SealsIn, useReveal, SmallGroup } from "./Chain";
import { AmountField } from "./ui";

const DAY = 86_400;
const u = (v: bigint) => `${fromBaseUnits(v)} U`;

/** The sample, saved for this tab. `shared` is when access ends, 0 once taken back, or null if never shared. */
export function useSample(liveBps: number | null) {
  const [saved] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(SAMPLE_KEY) ?? "null") as { v: string; clock: number; shared: number | null } | null; } catch { return null; }
  });
  const [state, set] = useState<SampleVenus>(() => unpackVenus(saved?.v));
  const [clock, setClock] = useState(() => (typeof saved?.clock === "number" ? saved.clock : Math.floor(Date.now() / 1000)));
  const [shared, setShared] = useState<number | null>(() => (typeof saved?.shared === "number" ? saved.shared : null));
  useEffect(() => {
    try { sessionStorage.setItem(SAMPLE_KEY, JSON.stringify({ v: packVenus(state), clock, shared })); } catch { /* private mode */ }
  }, [state, clock, shared]);
  useEffect(() => set((s) => withRate(s, liveBps)), [liveBps, state]);
  const access: "never" | "open" | "ended" | "taken" = shared === null ? "never" : shared === 0 ? "taken" : shared > clock ? "open" : "ended";
  return { state, set, clock, setClock, shared, access, setShared };
}
export type SampleState = ReturnType<typeof useSample>;

function SampleBalances({ s }: { s: SampleState }) {
  const [shown, reveal] = useReveal(() => mark("reveal"));
  return (
    <>
      <dl className="vbal">
        <div><dt>In Venus, with interest</dt><dd data-testid="v-worth">{shown ? u(worth(s.state, s.clock)) : HIDDEN}</dd></div>
        <div><dt>Private U (cU)</dt><dd data-testid="v-cu">{shown ? u(s.state.u) : HIDDEN}</dd></div>
      </dl>
      <div className="btnrow rv">
        <button type="button" className="btn sm" onClick={() => reveal(!shown)}>{shown ? "Hide" : "Reveal"}</button>
        {shown && <SealsIn />}
      </div>
    </>
  );
}

function Clock({ s }: { s: SampleState }) {
  if (worth(s.state, s.clock) === 0n) return null;
  return (
    <div className="clockbar">
      <span>Sample clock</span>
      <button type="button" className="btn sm" onClick={() => s.setClock(s.clock + 30 * DAY)}>+30 days</button>
    </div>
  );
}

export function SamplePanel({ s: { state: s, set, clock, setClock, ...rest } }: { s: SampleState }) {
  const [tab, setTab] = useState<SampleSide>("deposit");
  const [amount, setAmount] = useState("100");
  const [out, setOut] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const all4 = { state: s, set, clock, setClock, ...rest };

  const text = tab === "deposit" ? amount : out;
  const parsed = parseAmount(text);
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
  };
  const step = () => {
    if (!b) return;
    if (b.stage === "claim") {
      const leaving = b.side === "redeem";
      setNote(leaving ? "Done. It is back as private U (cU), with interest." : "Done. Your private share is earning.");
      mark(leaving ? "withdraw" : "deposit");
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
            <b>Your {outSide ? "withdrawal" : "deposit"}</b>
            <ol className="vb-s" aria-label="Progress">
              {["Waiting", "Moving", outSide ? "Ready" : "In Venus"].map((t, i) => (
                <li key={t} className={i < at ? "past" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>{t}</li>
              ))}
            </ol>
          </div>
          <p>
            {b.stage === "open" && (wait ? <>Waiting <b>{wait}</b> for other {outSide ? "withdrawals" : "deposits"}, so the amounts mix. 2 wallets in: you and a made-up one.</> : <>2 wallets in, ready to go.</>)}
            {b.stage === "closed" && <>One more step. Zama decrypts the total only, and it goes {outSide ? "out of" : "to"} Venus.</>}
            {b.stage === "claim" && <>Done. The public total is <b data-testid="sample-total">{u(batchTotal(b))}</b> from 2 wallets. Your part is still private.</>}
          </p>
          {b.stage === "claim" && (
            <p className="hint">The made-up wallet {outSide ? "took out" : "put in"} {u(SAMPLE_OTHER)}. With only two people, that wallet could subtract its part and learn yours.</p>
          )}
          <div className="btnrow">
            {wait ? (
              <button type="button" className="btn primary" onClick={() => setClock(clock + BATCH_WAIT)}>Skip 2 minutes</button>
            ) : (
              <button type="button" className="btn primary" onClick={step}>
                {b.stage === "open" ? (outSide ? "Start the withdrawal" : "Send it to Venus") : b.stage === "closed" ? (outSide ? "Take it out of Venus" : "Finish the deposit") : outSide ? "Get my private U" : "Get my private share"}
              </button>
            )}
            {b.stage === "open" && (
              <button type="button" className="btn sm" onClick={() => { set(leave(s, clock)); setNote(outSide ? "You left. The whole amount is back in the vault." : "You left. The whole amount is back."); }}>Leave</button>
            )}
          </div>
        </div>
      )}
      {note && <p className="status ok" role="status">{note}</p>}
      <div className="seg ptabs" role="group" aria-label="Action">
        <button type="button" aria-pressed={tab === "deposit"} onClick={() => setTab("deposit")}>Deposit</button>
        <button type="button" aria-pressed={tab === "redeem"} onClick={() => setTab("redeem")}>Withdraw</button>
      </div>
      {b ? (
        <p className="hint">Finish the steps above first. The sample does one at a time.</p>
      ) : tab === "redeem" && w === 0n ? (
        <p className="hint">Nothing in Venus yet. Deposit first, then get your private share.</p>
      ) : (
        <>
          <AmountField id="v-amt" label="Amount" value={text} onChange={tab === "deposit" ? setAmount : setOut} token="U">
            {text !== "" && !parsed.ok && <p className="err">{parsed.error}</p>}
            {over && <p className="err">{tab === "deposit" ? "More than your private U." : "That is more than you have in Venus."}</p>}
            {tab === "redeem" && <button type="button" className="linkish" onClick={() => setOut(all)}>Withdraw all</button>}
          </AmountField>
          <button type="button" className="btn primary" disabled={!parsed.ok || over} onClick={go}>
            {tab === "deposit" ? "Deposit privately" : "Withdraw privately"}
          </button>
          {tab === "deposit" && <p className="hint">Your amount is encrypted in your browser. {WAIT_LINE}</p>}
          {tab === "redeem" && <p className="hint">{WITHDRAW_LINE}</p>}
          <SmallGroup joiners={1} />
          <p className="hint">Sample only. It earns {(rateBps(s) / 100).toFixed(2)}% a year on the sample clock{s.bps === null ? "" : ", the rate read from Venus"}.</p>
        </>
      )}
      <SampleBalances s={all4} />
      <Clock s={all4} />
    </>
  );
}

/** My position in the sample, with the screen of the person you share it with. */
export function SamplePosition({ s, goVault }: { s: SampleState; goVault: () => void }) {
  const w = worth(s.state, s.clock);
  const open = s.access === "open";
  return (
    <div className="wrap two">
      <div className="stack">
        <section className="card priv" aria-label="My position">
          <h2>In the vault</h2>
          <SampleBalances s={s} />
          <Clock s={s} />
          {w === 0n && <p className="hint">Nothing in the vault yet. Make a sample deposit first.</p>}
          <button type="button" className="btn" onClick={goVault}>{w > 0n ? "Deposit or withdraw" : "Make a deposit"}</button>
        </section>
      </div>
      <div className="stack">
        <section className="card priv" aria-label="Share my position" data-testid="share">
          <h2>Let someone see it</h2>
          <p className="hint">An accountant, an auditor, a partner. They can read your position until the day you pick. They can never move it.</p>
          <dl className="drows">
            <div><dt>You</dt><dd>When you press Reveal</dd></div>
            <div><dt>Your accountant</dt><dd data-testid="share-state">{{ open: `Can read until ${whenTz(s.shared!)}`, ended: `Ended ${whenTz(s.shared!)}`, taken: "Taken back", never: "Can't read it" }[s.access]}</dd></div>
            <div><dt>Everyone else</dt><dd>Never</dd></div>
          </dl>
          <button type="button" className={`btn${open ? "" : " primary"}`} disabled={!open && w === 0n} onClick={() => {
            if (open) { s.setShared(0); mark("share"); } else s.setShared(s.clock + DAY);
          }}>{open ? "Take it back" : "Share for 1 day"}</button>
        </section>
        <section className={`card theirs${open ? " open" : ""}`} aria-label="Their screen" data-testid="theirs">
          <small>Your accountant's screen</small>
          <b>{open ? u(w) : HIDDEN}</b>
          <p>{{ open: "They see your position, and nothing else of yours.", ended: "Refused. The time you set has ended.", taken: "Refused. You took it back.", never: "Refused. You have not shared it." }[s.access]}</p>
        </section>
      </div>
    </div>
  );
}
