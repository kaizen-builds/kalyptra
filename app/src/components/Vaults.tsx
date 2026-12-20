// Yield vaults: a catalogue, one vault's detail, one action, and your
// portfolio. Simple mode shows what most people need; Pro shows the maths,
// the commitment and who can decrypt what.
//
// Sample mode runs the whole flow locally with the same checks and maths as
// KalyptraYieldGate. Live mode shows the catalogue but can't deposit until
// the contract is on BSC testnet (it is not yet), and says so.
import { useState, type ReactNode } from "react";

import { fromBaseUnits, parseUsdcAmount } from "../lib/csv";
import {
  VAULTS,
  exitCheck,
  exitQuote,
  gateCheck,
  lockLabel,
  pct,
  quote,
  strategyCommitment,
  type VaultTerms,
} from "../lib/vaults";
import { AmountField, Choice, I, More } from "./ui";

type Level = "simple" | "pro";
type Filter = "all" | "open" | "approved" | "low";
type Position = { principal: bigint; lastDepositAt: number };
type Try = { vault: string; what: string; result: string; ok: boolean };

const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;
const DAY = 86_400;

function RiskTag({ risk }: { risk: VaultTerms["risk"] }) {
  return <span className={`risk r-${risk.toLowerCase()}`}>{risk} risk</span>;
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div>
      <span>{k}</span>
      <span>{children}</span>
    </div>
  );
}

/** Shared by Sample and Live: the catalogue cards. */
function Catalogue({ level, open, positions }: { level: Level; open: (id: number) => void; positions: Record<number, Position> }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = VAULTS.filter((v) =>
    filter === "open" ? !v.gated : filter === "approved" ? v.gated : filter === "low" ? v.risk === "Low" : true,
  );
  return (
    <section aria-label="Vaults">
      <Choice
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { v: "all", label: "All" },
          { v: "open", label: "Open to all" },
          { v: "approved", label: "Approved only" },
          { v: "low", label: "Low risk" },
        ]}
      />
      <div className="vgrid">
        {shown.map((v) => (
          <button key={v.id} type="button" className="card vcard" onClick={() => open(v.id)} aria-label={`Open ${v.name}`}>
            <span className="vhead">
              <span className="vname serif">{v.name}</span>
              <span className="chip smp">Mock strategy</span>
            </span>
            <span className="hint">{v.tagline}</span>
            <span className="vapy serif">{pct(v.apyBps)}</span>
            <span className="lbl">Simulated APY · cUSDC</span>
            <span className="pv">
              <Row k="Risk">
                <RiskTag risk={v.risk} />
              </Row>
              <Row k="Lock">{lockLabel(v.lockSeconds)}</Row>
              <Row k="Fees in / out">
                {pct(v.entryFeeBps)} / {pct(v.exitFeeBps)}
              </Row>
              <Row k="Who can enter">{v.gated ? "Approved wallets" : "Anyone"}</Row>
              {level === "pro" && (
                <>
                  <Row k="Auditor">{v.auditor ? v.auditor.label : "None"}</Row>
                  <Row k="Strategy commitment">
                    <code>{short(strategyCommitment(v.composition))}</code>
                  </Row>
                </>
              )}
            </span>
            {positions[v.id] && <span className="chip">You're in</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Who can read what, for one vault. The same rows as the contract's ACL grants. */
function AclTable({ v }: { v: VaultTerms }) {
  return (
    <table className="ptable">
      <thead>
        <tr>
          <th>What</th>
          <th>Who can read it</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Your position, its yield and your payout</td>
          <td>You{v.auditor ? ` and ${v.auditor.label} (${v.auditor.address.slice(0, 8)}…)` : " only"}</td>
        </tr>
        <tr>
          <td>The vault's reserve and fees</td>
          <td>The curator</td>
        </tr>
        <tr>
          <td>The strategy's weights</td>
          <td>The curator and whoever they share it with. On chain: a hash only</td>
        </tr>
        <tr>
          <td>That you deposited or exited, when, and the depositor count</td>
          <td>Everyone</td>
        </tr>
        <tr>
          <td>Terms: APY, risk, lock, fees, allowlist, auditor</td>
          <td>Everyone</td>
        </tr>
        <tr>
          <td>Adding funds to and cashing out of Kalyptra</td>
          <td>Everyone: those amounts are public</td>
        </tr>
      </tbody>
    </table>
  );
}

/** Check a composition document against the vault's public commitment. */
function CommitmentCheck({ v }: { v: VaultTerms }) {
  const [doc, setDoc] = useState("");
  const commitment = strategyCommitment(v.composition);
  const got = doc.trim() ? strategyCommitment(doc.trim()) : null;
  return (
    <div className="f">
      <span className="lbl">Strategy commitment (public)</span>
      <code className="hash">{commitment}</code>
      <p className="hint">
        The weights are hidden. The vault publishes only this hash of the strategy document. An auditor who gets the
        document can check it was not swapped.
      </p>
      <label className="lbl" htmlFor={`doc-${v.id}`}>
        Paste a strategy document to check it
      </label>
      <textarea id={`doc-${v.id}`} className="in" rows={3} value={doc} onChange={(e) => setDoc(e.target.value)} />
      <div className="btnrow">
        <button type="button" className="btn" onClick={() => setDoc(v.composition)}>
          Load the auditor's copy (demo)
        </button>
      </div>
      {got && (
        <p className={got === commitment ? "status ok" : "err"}>
          {got === commitment ? "Matches the commitment." : `Does not match. This document hashes to ${short(got)}.`}
        </p>
      )}
      <p className="hint">In this demo the auditor's copy ships with the app so you can try it. A real curator shares it privately.</p>
    </div>
  );
}

function Detail({
  v,
  level,
  back,
  action,
}: {
  v: VaultTerms;
  level: Level;
  back: () => void;
  action: ReactNode;
}) {
  return (
    <div className="stack">
      <button type="button" className="txt" onClick={back}>
        ← All vaults
      </button>
      <div className="two">
        <div className="stack">
          <section className="card fcard">
            <span className="vhead">
              <h2 className="vname serif">{v.name}</h2>
              <span className="chip smp">Mock strategy</span>
              <RiskTag risk={v.risk} />
            </span>
            <p className="hint">{v.tagline}</p>
            <div className="pv">
              <Row k="Simulated APY">{pct(v.apyBps)}</Row>
              <Row k="Asset">cUSDC (encrypted)</Row>
              <Row k="Lock">{lockLabel(v.lockSeconds)} from your last deposit</Row>
              <Row k="Entry fee">{pct(v.entryFeeBps)}</Row>
              <Row k="Exit fee">{pct(v.exitFeeBps)} of what you take out</Row>
              <Row k="Who can enter">{v.gated ? "Approved wallets only" : "Anyone"}</Row>
              <Row k="Auditor">{v.auditor ? `${v.auditor.label} can read your position` : "None. Only you can read your position"}</Row>
            </div>
          </section>
          <section className="card fcard">
            <h3 className="ct">What it holds</h3>
            <ul className="bul">
              {v.publicBuckets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p className="hint">Buckets are public. Weights are not.</p>
            {level === "pro" ? <CommitmentCheck v={v} /> : <More label="How the hidden strategy is checked"><CommitmentCheck v={v} /></More>}
          </section>
          <section className="card fcard">
            <h3 className="ct">Leaving</h3>
            <p className="hint">
              Exit takes your whole position, its simulated yield, minus the {pct(v.exitFeeBps)} exit fee. The curator can pause
              new deposits but can never pause an exit. If the reserve can't cover the yield, you get your money back with 0
              yield, never part.
            </p>
          </section>
          <section className="card fcard">
            <h3 className="ct">Risks</h3>
            <ul className="bul">
              {v.risks.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>
          <section className="card fcard">
            <h3 className="ct">Who can read what</h3>
            <AclTable v={v} />
          </section>
        </div>
        <aside className="card sum">{action}</aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ sample

export function SampleVaults({ priv, setPriv }: { priv: bigint; setPriv: (v: bigint) => void }) {
  const [level, setLevel] = useState<Level>("simple");
  const [openId, setOpenId] = useState<number | null>(null);
  const [positions, setPositions] = useState<Record<number, Position>>({});
  const [eligible, setEligible] = useState<Record<number, boolean>>({});
  const [paused, setPaused] = useState<Record<number, boolean>>({});
  const [reserveShort, setReserveShort] = useState(false);
  const [clock, setClock] = useState(() => Math.floor(Date.now() / 1000)); // simulated chain time
  const [shown, setShown] = useState(false);
  const [log, setLog] = useState<Try[]>([]);
  const [amount, setAmount] = useState("500");
  const [note, setNote] = useState<string | null>(null);
  const amt = parseUsdcAmount(amount);
  const add = (t: Try) => setLog((l) => [t, ...l].slice(0, 12));

  function deposit(v: VaultTerms) {
    if (!amt.ok) return;
    const refusal = gateCheck(v, { exists: true, paused: !!paused[v.id], eligible: !!eligible[v.id] });
    if (refusal) {
      setNote(null);
      return add({ vault: v.name, what: "Deposit", result: `Refused: ${refusal.error}. ${refusal.plain}`, ok: false });
    }
    const prev = positions[v.id]?.principal ?? 0n;
    // Same as the contract: over the cap, or more than you hold, moves 0.
    if (amt.value > priv || prev + amt.value > 1_000_000_000_000n) {
      add({ vault: v.name, what: "Deposit", result: "Accepted, but 0 moved: more than your private balance or the position cap.", ok: false });
      return;
    }
    const q = quote(v, amt.value, 0);
    setPriv(priv - amt.value);
    setPositions({ ...positions, [v.id]: { principal: prev + q.position, lastDepositAt: clock } });
    setNote(`Sample: ${fromBaseUnits(q.position)} cUSDC is in ${v.name}. The explorer shows that you deposited, not how much.`);
    add({ vault: v.name, what: "Deposit", result: `In. Entry fee ${fromBaseUnits(q.entryFee)}, position +${fromBaseUnits(q.position)}. Lock restarts.`, ok: true });
  }

  function exit(v: VaultTerms) {
    const p = positions[v.id];
    if (!p) return add({ vault: v.name, what: "Exit", result: "Refused: NoPosition. You are not in this vault.", ok: false });
    const lock = exitCheck(p.lastDepositAt, v.lockSeconds, clock);
    if (lock) return add({ vault: v.name, what: "Exit", result: `Refused: ${lock.error}. ${lock.plain}`, ok: false });
    const q = exitQuote(v, p.principal, clock - p.lastDepositAt, !reserveShort);
    setPriv(priv + q.payout);
    const next = { ...positions };
    delete next[v.id];
    setPositions(next);
    add({
      vault: v.name,
      what: "Exit",
      result: `Out. ${fromBaseUnits(q.payout)} back to your private balance (yield ${fromBaseUnits(q.yieldDue)}, exit fee ${fromBaseUnits(q.exitFee)}).`,
      ok: true,
    });
  }

  const v = openId === null ? null : VAULTS[openId];
  const levelSwitch = (
    <Choice
      label="View"
      value={level}
      onChange={setLevel}
      options={[
        { v: "simple", label: "Simple" },
        { v: "pro", label: "Pro" },
      ]}
    />
  );

  const portfolio = (
    <section className="card fcard" aria-label="Your vaults">
      <h3 className="ct">Your vaults</h3>
      {Object.keys(positions).length === 0 ? (
        <p className="hint">No positions yet. Pick a vault below.</p>
      ) : (
        <table className="ptable">
          <thead>
            <tr>
              <th>Vault</th>
              <th>Position</th>
              <th>Worth now</th>
              <th>Unlocks</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {Object.entries(positions).map(([id, p]) => {
              const vt = VAULTS[Number(id)];
              const q = exitQuote(vt, p.principal, clock - p.lastDepositAt, !reserveShort);
              const lock = exitCheck(p.lastDepositAt, vt.lockSeconds, clock);
              return (
                <tr key={id}>
                  <td>{vt.name}</td>
                  <td>{shown ? `${fromBaseUnits(p.principal)} cUSDC` : "••••••"}</td>
                  <td>{shown ? `${fromBaseUnits(q.payout)} cUSDC` : "••••••"}</td>
                  <td>{lock ? new Date((p.lastDepositAt + vt.lockSeconds) * 1000).toLocaleDateString() : "Now"}</td>
                  <td>
                    <button type="button" className="btn" onClick={() => exit(vt)}>
                      Exit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="btnrow">
        {!shown && (
          <button type="button" className="txt" onClick={() => setShown(true)}>
            <I n="eye" />
            Reveal my positions
          </button>
        )}
        <button type="button" className="btn" onClick={() => setClock(clock + DAY)}>
          Skip 1 day
        </button>
        <button type="button" className="btn" onClick={() => setClock(clock + 30 * DAY)}>
          Skip 30 days
        </button>
      </div>
      <p className="hint">
        Sample clock: {new Date(clock * 1000).toLocaleDateString()}. Only you{" "}
        and a vault's named auditor can reveal a position. The explorer shows that you are in, not how much.
      </p>
    </section>
  );

  return (
    <div className="stack">
      <div className="vtop">
        <p className="hint">
          Earn simulated yield on encrypted cUSDC. Pick a vault, check its terms, deposit in one step. Every strategy here is a
          mock: nothing is invested.
        </p>
        {levelSwitch}
      </div>
      {portfolio}
      {v ? (
        <Detail
          v={v}
          level={level}
          back={() => setOpenId(null)}
          action={
            <>
              <h3>Deposit</h3>
              <AmountField id="yv-amt" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
                <p className="hint">From your private balance. The amount stays encrypted.</p>
                {!amt.ok && <p className="err">{amt.error}</p>}
              </AmountField>
              {v.gated && (
                <div className="egate">
                  <span className="lbl">Entry check</span>
                  <p className="hint">
                    {eligible[v.id] ? "Your wallet is on the approved list." : "Your wallet is not on the approved list yet."}
                  </p>
                  <label className="chk">
                    <input
                      type="checkbox"
                      checked={!!eligible[v.id]}
                      onChange={(e) => setEligible({ ...eligible, [v.id]: e.target.checked })}
                    />{" "}
                    Sample: the curator approved my wallet
                  </label>
                </div>
              )}
              {v.auditor && <p className="hint">By depositing you agree that {v.auditor.label} can read your position.</p>}
              {amt.ok && (
                <div className="pv">
                  <Row k="Entry fee">{fromBaseUnits(quote(v, amt.value, 0).entryFee)} cUSDC</Row>
                  <Row k="Your position">{fromBaseUnits(quote(v, amt.value, 0).position)} cUSDC</Row>
                  <Row k="Unlocks">{new Date((clock + v.lockSeconds) * 1000).toLocaleDateString()}</Row>
                  {level === "pro" && (
                    <>
                      <Row k="After 30 days, if held">{fromBaseUnits(quote(v, amt.value, 30 * DAY).payout)} cUSDC</Row>
                      <Row k="After 1 year, if held">{fromBaseUnits(quote(v, amt.value, 365 * DAY).payout)} cUSDC</Row>
                    </>
                  )}
                </div>
              )}
              <button className="btn primary" disabled={!amt.ok} onClick={() => deposit(v)}>
                Deposit into {v.name}
              </button>
              {note && <p className="status ok">{note}</p>}
              {level === "pro" && (
                <More label="Curator controls (sample)">
                  <label className="chk">
                    <input type="checkbox" checked={!!paused[v.id]} onChange={(e) => setPaused({ ...paused, [v.id]: e.target.checked })} />{" "}
                    Pause new deposits
                  </label>
                  <label className="chk">
                    <input type="checkbox" checked={reserveShort} onChange={(e) => setReserveShort(e.target.checked)} /> Reserve runs
                    short
                  </label>
                  <p className="hint">Pausing blocks deposits, never exits. A short reserve pays principal and 0 yield.</p>
                </More>
              )}
            </>
          }
        />
      ) : (
        <Catalogue level={level} open={setOpenId} positions={positions} />
      )}
      {log.length > 0 && (
        <section className="card fcard" aria-label="What the vault did">
          <h3 className="ct">What the vault did</h3>
          <table className="ptable">
            <thead>
              <tr>
                <th>Vault</th>
                <th>Tried</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {log.map((t, i) => (
                <tr key={log.length - i}>
                  <td>{t.vault}</td>
                  <td>{t.what}</td>
                  <td className={t.ok ? "yes" : "no"}>{t.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint" style={{ marginTop: 12 }}>
            Error names match KalyptraYieldGate. Try an approved-only vault without approval, an early exit, or a paused vault (Pro).
          </p>
        </section>
      )}
    </div>
  );
}

// -------------------------------------------------------------------- live

export function LiveVaults() {
  const [level, setLevel] = useState<Level>("simple");
  const [openId, setOpenId] = useState<number | null>(null);
  const v = openId === null ? null : VAULTS[openId];
  return (
    <div className="stack">
      <div className="vtop">
        <p className="st warn">
          Not on BSC testnet yet. The vault contract is written and tested (10 tests), but not deployed, so Live mode can't
          deposit. Switch to Sample to walk the whole flow.
        </p>
        <Choice
          label="View"
          value={level}
          onChange={setLevel}
          options={[
            { v: "simple", label: "Simple" },
            { v: "pro", label: "Pro" },
          ]}
        />
      </div>
      {v ? (
        <Detail
          v={v}
          level={level}
          back={() => setOpenId(null)}
          action={
            <>
              <h3>Deposit</h3>
              <p className="hint">Deposits open here once the vault is deployed on BSC testnet.</p>
              <button className="btn primary" disabled>
                Deposit into {v.name}
              </button>
            </>
          }
        />
      ) : (
        <Catalogue level={level} open={setOpenId} positions={{}} />
      )}
    </div>
  );
}
