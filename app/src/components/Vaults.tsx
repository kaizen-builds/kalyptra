// Kalyptra vaults: catalogue, one vault's detail with one action, your
// portfolio, and the evidence. Simple mode shows what most people need; Pro
// shows the checks, the maths, the commitment and the raw error names.
//
// Sample mode runs every check and all the maths of KalyptraYieldGate in the
// browser (lib/vaults.ts, tested against the contract's numbers). Live mode
// shows the real terms but can't deposit: the contract is tested, not
// deployed on BSC testnet yet, and the page says so.
import { useState, type ReactNode } from "react";

import { fromBaseUnits, parseUsdcAmount } from "../lib/csv";
import {
  MAX_POSITION,
  VAULTS,
  exitCheck,
  exitQuote,
  lockLabel,
  pct,
  quote,
  runDeposit,
  strategyCommitment,
  type Check,
  type VaultTerms,
} from "../lib/vaults";
import { AmountField, Choice, I, More } from "./ui";

export type VaultView = "vaults" | "portfolio" | "evidence";
type Level = "simple" | "pro";
type Filter = "all" | "open" | "approved" | "low";
type Position = { principal: bigint; lastDepositAt: number };
type Event = { at: number; vault: string; what: string; result: string; ok: boolean; checks?: Check[] };

const DAY = 86_400;
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;
const amt = (v: bigint) => `${fromBaseUnits(v)} cUSDC`;
const date = (s: number) => new Date(s * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function RiskTag({ risk }: { risk: VaultTerms["risk"] }) {
  return <span className={`risk r-${risk.toLowerCase()}`}>{risk}</span>;
}

function Stat({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="stat">
      <span className="lbl">{k}</span>
      <b>{children}</b>
    </div>
  );
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div>
      <span>{k}</span>
      <span>{children}</span>
    </div>
  );
}

function LevelSwitch({ level, setLevel }: { level: Level; setLevel: (l: Level) => void }) {
  return (
    <div className="seg lvl" role="group" aria-label="Detail level">
      <button type="button" aria-pressed={level === "simple"} onClick={() => setLevel("simple")}>
        Simple
      </button>
      <button type="button" aria-pressed={level === "pro"} onClick={() => setLevel("pro")}>
        Pro
      </button>
    </div>
  );
}

// ------------------------------------------------------------- catalogue

function Catalogue({
  level,
  open,
  positions,
  live,
}: {
  level: Level;
  open: (id: number) => void;
  positions: Record<number, Position>;
  live: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const tabs: { v: Filter; label: string }[] = [
    { v: "all", label: "All" },
    { v: "open", label: "Open to all" },
    { v: "approved", label: "Approved only" },
    { v: "low", label: "Low risk" },
  ];
  const shown = VAULTS.filter((v) =>
    filter === "open" ? !v.gated : filter === "approved" ? v.gated : filter === "low" ? v.risk === "Low" : true,
  );
  return (
    <section aria-label="Vaults">
      <div className="utabs" role="tablist" aria-label="Filter vaults">
        {tabs.map((t) => (
          <button key={t.v} type="button" role="tab" aria-selected={filter === t.v} onClick={() => setFilter(t.v)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="vtable" role="table" aria-label="Vault catalogue">
        <div className="vtr vth" role="row">
          <span role="columnheader">Vault</span>
          <span role="columnheader">Simulated APY</span>
          <span role="columnheader">Risk</span>
          <span role="columnheader">Lock</span>
          <span role="columnheader">Fees in / out</span>
          <span role="columnheader">Min. deposit</span>
          <span role="columnheader">Entry</span>
          <span role="columnheader" className="sr">
            Action
          </span>
        </div>
        {shown.map((v) => (
          <div key={v.id} className="vtr" role="row" onClick={() => open(v.id)}>
            <span role="cell" className="vcell-name">
              <span className="vn">
                <b className="serif">{v.name}</b>
                <span className="chip smp">Mock</span>
                {positions[v.id] && <span className="chip">You're in</span>}
              </span>
              <small>{level === "pro" ? <code>{short(strategyCommitment(v.composition))}</code> : v.tagline}</small>
            </span>
            <span role="cell" className="vapy" data-k="Simulated APY">
              {pct(v.apyBps)}
            </span>
            <span role="cell" data-k="Risk">
              <RiskTag risk={v.risk} />
            </span>
            <span role="cell" data-k="Lock">
              {lockLabel(v.lockSeconds)}
            </span>
            <span role="cell" data-k="Fees in / out">
              {pct(v.entryFeeBps)} / {pct(v.exitFeeBps)}
            </span>
            <span role="cell" data-k="Min. deposit">
              {fromBaseUnits(v.minTicket)}
            </span>
            <span role="cell" data-k="Entry">
              {v.gated ? "Approved" : "Anyone"}
            </span>
            <span role="cell" className="vact">
              <button
                type="button"
                className="btn primary sm"
                aria-label={`Open ${v.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  open(v.id);
                }}
              >
                {live ? "View" : "Deposit"}
              </button>
            </span>
          </div>
        ))}
      </div>
      <p className="hint vnote">
        Every strategy is a mock. Nothing is invested. The APY is simulated and paid from a reserve the curator funds. Amounts
        and positions are encrypted. That you deposited, and when, is public.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------- detail

function CommitmentCheck({ v }: { v: VaultTerms }) {
  const [doc, setDoc] = useState("");
  const commitment = strategyCommitment(v.composition);
  const got = doc.trim() ? strategyCommitment(doc.trim()) : null;
  return (
    <div className="f">
      <span className="lbl">Strategy commitment, on chain</span>
      <code className="hash">{commitment}</code>
      <label className="lbl" htmlFor={`doc-${v.id}`}>
        Check a strategy document against it
      </label>
      <textarea id={`doc-${v.id}`} rows={3} value={doc} onChange={(e) => setDoc(e.target.value)} />
      <div className="btnrow">
        <button type="button" className="btn sm" onClick={() => setDoc(v.composition)}>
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

function ChecksTable({ checks, pro, pending }: { checks: Check[]; pro: boolean; pending?: boolean }) {
  return (
    <div className="scroll">
      <table className="ptable checks">
        <thead>
          <tr>
            <th>Check</th>
            <th>Who sees the result</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((c) => (
            <tr key={c.name}>
              <td>{c.name}</td>
              <td>{c.kind === "public" ? "Everyone (it reverts)" : "Only you (encrypted)"}</td>
              {pending ? (
                <td>At deposit</td>
              ) : (
                <td className={c.pass ? "yes" : "no"}>
                  {c.pass ? "Pass" : "Fail"}
                  {pro && <small>{c.detail}</small>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AclTable({ v }: { v?: VaultTerms }) {
  const reader = v ? (v.auditor ? `You and ${v.auditor.label}` : "You only") : "You, and the vault's auditor if it names one";
  return (
    <div className="scroll">
      <table className="ptable">
        <thead>
          <tr>
            <th>Data</th>
            <th>Who can read it</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Deposit amount, position, yield, payout</td>
            <td>{reader}</td>
          </tr>
          <tr>
            <td>Result of the encrypted entry checks</td>
            <td>You only</td>
          </tr>
          <tr>
            <td>Reserve and fees collected</td>
            <td>The curator</td>
          </tr>
          <tr>
            <td>Strategy weights</td>
            <td>The curator and who they share it with. On chain: a hash</td>
          </tr>
          <tr>
            <td>That you deposited or exited, and when</td>
            <td>Everyone</td>
          </tr>
          <tr>
            <td>Depositor count, terms, approved list, auditor</td>
            <td>Everyone</td>
          </tr>
          <tr>
            <td>Shield and unshield amounts (getting cUSDC in and out)</td>
            <td>Everyone</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Detail({
  v,
  level,
  setLevel,
  back,
  depositors,
  action,
  checks,
}: {
  v: VaultTerms;
  level: Level;
  setLevel: (l: Level) => void;
  back: () => void;
  depositors: number | null;
  action: ReactNode;
  checks: ReactNode;
}) {
  const pro = level === "pro";
  return (
    <div className="stack">
      <div className="dtop">
        <button type="button" className="txt" onClick={back}>
          ← All vaults
        </button>
        <LevelSwitch level={level} setLevel={setLevel} />
      </div>
      <header className="dhead">
        <h2 className="vname serif">{v.name}</h2>
        <span className="chip smp">Mock strategy</span>
        <span className="hint">{v.tagline}</span>
      </header>
      <div className="stats">
        <Stat k="Simulated APY">
          <span className="g">{pct(v.apyBps)}</span>
        </Stat>
        <Stat k="Risk">
          <RiskTag risk={v.risk} />
        </Stat>
        <Stat k="Lock">{lockLabel(v.lockSeconds)}</Stat>
        <Stat k="Fees in / out">
          {pct(v.entryFeeBps)} / {pct(v.exitFeeBps)}
        </Stat>
        <Stat k="Min. deposit">{fromBaseUnits(v.minTicket)}</Stat>
        {pro && <Stat k="Depositors">{depositors ?? "Not deployed"}</Stat>}
      </div>
      <div className="two">
        <div className="stack">
          <section className="card fcard">
            <h3 className="ct">Entry checks</h3>
            <p className="hint">
              Two checks are public and stop the transaction. Three run on the encrypted amount. They can't stop it without
              revealing the amount, so a failed one moves 0 or sends it straight back. Only you can decrypt their result.
            </p>
            {checks}
          </section>
          <section className="card fcard">
            <h3 className="ct">Strategy</h3>
            <ul className="bul">
              {v.publicBuckets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p className="hint">The buckets are public. The weights are hidden behind a commitment.</p>
            {pro ? (
              <CommitmentCheck v={v} />
            ) : (
              <More label="Check the hidden strategy">
                <CommitmentCheck v={v} />
              </More>
            )}
          </section>
          <section className="card fcard">
            <h3 className="ct">Who can read what</h3>
            {pro ? (
              <AclTable v={v} />
            ) : (
              <p className="hint">
                {v.auditor
                  ? `Your position: you and ${v.auditor.label}. Everyone else sees that you deposited, not how much.`
                  : "Your position: only you. Everyone else sees that you deposited, not how much."}
              </p>
            )}
          </section>
          <section className="card fcard">
            <h3 className="ct">Exit and risks</h3>
            <p className="hint">
              Exit takes your whole position and its simulated yield, minus the {pct(v.exitFeeBps)} exit fee, after the{" "}
              {lockLabel(v.lockSeconds)} lock. The curator can pause deposits, never exits. A short reserve pays principal and 0
              yield, never part.
            </p>
            <ul className="bul">
              {v.risks.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="card sum">{action}</aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ app

export function VaultsApp({ view, live, go }: { view: VaultView; live: boolean; go: (v: VaultView) => void }) {
  const [level, setLevel] = useState<Level>("simple");
  const [openId, setOpenId] = useState<number | null>(null);
  // Sample state. Starts with a private balance, as if already shielded.
  const [priv, setPriv] = useState(4_280_000_000n);
  const [positions, setPositions] = useState<Record<number, Position>>({});
  const [depositors, setDepositors] = useState<Record<number, number>>({ 0: 14, 1: 6, 2: 3 });
  const [eligible, setEligible] = useState<Record<number, boolean>>({});
  const [paused, setPaused] = useState<Record<number, boolean>>({});
  const [reserveShort, setReserveShort] = useState(false);
  const [clock, setClock] = useState(() => Math.floor(Date.now() / 1000));
  const [shown, setShown] = useState(false);
  const [log, setLog] = useState<Event[]>([]);
  const [amount, setAmount] = useState("500");
  const [act, setAct] = useState<"deposit" | "exit">("deposit");
  const [last, setLast] = useState<Event | null>(null);
  const parsed = parseUsdcAmount(amount);
  const pro = level === "pro";
  const add = (e: Event) => {
    setLog((l) => [e, ...l].slice(0, 20));
    setLast(e);
  };
  const open = (id: number) => {
    setOpenId(id);
    setLast(null);
    setAct("deposit");
    go("vaults");
    window.scrollTo({ top: 0 });
  };
  const state = (v: VaultTerms) => ({
    paused: !!paused[v.id],
    eligible: !!eligible[v.id],
    balance: priv,
    position: positions[v.id]?.principal ?? 0n,
  });

  function deposit(v: VaultTerms) {
    if (!parsed.ok) return;
    const pos = positions[v.id];
    const r = runDeposit(v, state(v), parsed.value);
    if (r.reverted) {
      return add({
        at: clock,
        vault: v.name,
        what: "Deposit",
        result: `Refused: ${r.reverted.error}. ${r.reverted.plain}`,
        ok: false,
        checks: r.checks,
      });
    }
    // The transaction went through: the depositor count moves and the lock restarts, pass or fail.
    if (!pos) setDepositors({ ...depositors, [v.id]: (depositors[v.id] ?? 0) + 1 });
    setPriv(priv - r.kept);
    setPositions({ ...positions, [v.id]: { principal: (pos?.principal ?? 0n) + r.added, lastDepositAt: clock } });
    const failed = r.checks.filter((c) => !c.pass);
    add({
      at: clock,
      vault: v.name,
      what: "Deposit",
      ok: failed.length === 0,
      checks: r.checks,
      result:
        failed.length === 0
          ? `In. ${amt(r.added)} added to your position, entry fee ${amt(r.entryFee)}.`
          : `Went through, but 0 kept. Failed: ${failed.map((c) => c.name.toLowerCase()).join("; ")}. Your balance is unchanged.`,
    });
  }

  function exit(v: VaultTerms) {
    const p = positions[v.id];
    if (!p) return add({ at: clock, vault: v.name, what: "Exit", result: "Refused: NoPosition. You are not in this vault.", ok: false });
    const lock = exitCheck(p.lastDepositAt, v.lockSeconds, clock);
    if (lock) return add({ at: clock, vault: v.name, what: "Exit", result: `Refused: ${lock.error}. ${lock.plain}`, ok: false });
    const q = exitQuote(v, p.principal, clock - p.lastDepositAt, !reserveShort);
    setPriv(priv + q.payout);
    const next = { ...positions };
    delete next[v.id];
    setPositions(next);
    add({
      at: clock,
      vault: v.name,
      what: "Exit",
      ok: true,
      result: `Out. ${amt(q.payout)} back to your private balance. Yield ${amt(q.yieldDue)}, exit fee ${amt(q.exitFee)}.`,
    });
  }

  // The one action panel. A render function, not a component, so the
  // amount field keeps focus while typing.
  function actionPanel(v: VaultTerms) {
    if (live) {
      return (
        <>
          <h3>Deposit</h3>
          <p className="st warn">Not on BSC testnet yet. The contract is tested, not deployed. Switch to Sample to try the whole flow.</p>
          <button className="btn primary" disabled>
            Deposit into {v.name}
          </button>
        </>
      );
    }
    const p = positions[v.id];
    const q = parsed.ok ? quote(v, parsed.value, 0) : null;
    const lock = p ? exitCheck(p.lastDepositAt, v.lockSeconds, clock) : null;
    const xq = p ? exitQuote(v, p.principal, clock - p.lastDepositAt, !reserveShort) : null;
    const mode = p ? act : "deposit";
    return (
      <>
        {p && (
          <Choice
            label="Action"
            value={act}
            onChange={setAct}
            options={[
              { v: "deposit", label: "Deposit" },
              { v: "exit", label: "Exit" },
            ]}
          />
        )}
        {mode === "deposit" ? (
          <>
            <AmountField id="yv-amt" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
              <p className="hint">Private balance: {shown ? amt(priv) : "hidden"}. The amount is encrypted in your browser.</p>
              {!parsed.ok && <p className="err">{parsed.error}</p>}
            </AmountField>
            {v.gated && !eligible[v.id] && (
              <div className="egate">
                <p>Approved wallets only. Yours is not on the list.</p>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    setEligible({ ...eligible, [v.id]: true });
                    add({ at: clock, vault: v.name, what: "Access", result: "The curator added your wallet (sample of setEligible).", ok: true });
                  }}
                >
                  Request access
                </button>
                <p className="hint">Sample: the curator approves at once.</p>
              </div>
            )}
            {v.auditor && <p className="hint">{v.auditor.label} will be able to read your position. This can't be undone.</p>}
            {q && (
              <div className="pv">
                <Row k="Entry fee">{amt(q.entryFee)}</Row>
                <Row k="Your position">{amt(q.position)}</Row>
                <Row k="Unlocks">{date(clock + v.lockSeconds)}</Row>
                {pro && parsed.ok && <Row k="Worth after 30 days">{amt(quote(v, parsed.value, 30 * DAY).payout)}</Row>}
                {pro && parsed.ok && <Row k="Worth after 1 year">{amt(quote(v, parsed.value, 365 * DAY).payout)}</Row>}
              </div>
            )}
            <button className="btn primary" disabled={!parsed.ok} onClick={() => deposit(v)}>
              Deposit into {v.name}
            </button>
          </>
        ) : (
          <>
            <div className="pv">
              <Row k="Position">{shown ? amt(p!.principal) : "••••••"}</Row>
              <Row k="You get now">{shown && xq ? amt(xq.payout) : "••••••"}</Row>
              <Row k="Unlocks">{lock ? date(p!.lastDepositAt + v.lockSeconds) : "Unlocked"}</Row>
            </div>
            {!shown && (
              <button type="button" className="txt" onClick={() => setShown(true)}>
                <I n="eye" />
                Reveal
              </button>
            )}
            <button className="btn primary" onClick={() => exit(v)}>
              Exit {v.name}
            </button>
          </>
        )}
        {last && last.vault === v.name && (
          <p className={last.ok ? "status ok" : "err"} role="status">
            {pro ? last.result : last.result.replace(/^Refused: \w+(\([^)]*\))?\. /, "Refused. ")}
          </p>
        )}
        {pro && (
          <More label="Curator controls (sample)">
            <label className="chk">
              <input type="checkbox" checked={!!paused[v.id]} onChange={(e) => setPaused({ ...paused, [v.id]: e.target.checked })} />{" "}
              Pause new deposits
            </label>
            <label className="chk">
              <input type="checkbox" checked={reserveShort} onChange={(e) => setReserveShort(e.target.checked)} /> Reserve runs short
            </label>
          </More>
        )}
      </>
    );
  }

  const clockBar = !live && (
    <div className="clockbar">
      <span>Sample clock: {date(clock)}</span>
      <button type="button" className="btn sm" onClick={() => setClock(clock + DAY)}>
        +1 day
      </button>
      <button type="button" className="btn sm" onClick={() => setClock(clock + 30 * DAY)}>
        +30 days
      </button>
    </div>
  );

  // ---- portfolio
  if (view === "portfolio") {
    const rows = live ? [] : Object.entries(positions);
    return (
      <div className="stack">
        {live && <p className="st warn">Not on BSC testnet yet, so Live has no positions to show. Switch to Sample.</p>}
        <div className="stats">
          <Stat k="Private balance">{live ? "-" : shown ? amt(priv) : "••••••"}</Stat>
          <Stat k="Vaults joined">{rows.length}</Stat>
          <Stat k="Who can see your amounts">
            You{rows.some(([id]) => VAULTS[Number(id)].auditor) ? " + named auditor" : ""}
          </Stat>
        </div>
        {!live && (
          <div className="btnrow pbar">
            <button type="button" className="txt" onClick={() => setShown(!shown)}>
              <I n="eye" />
              {shown ? "Hide amounts" : "Reveal my amounts"}
            </button>
            {clockBar}
          </div>
        )}
        <section className="card fcard" aria-label="Your vaults">
          <h3 className="ct">Positions</h3>
          {rows.length === 0 ? (
            <p className="hint">
              No positions yet.{" "}
              <button type="button" className="lnk" onClick={() => go("vaults")}>
                Browse vaults
              </button>
            </p>
          ) : (
            <div className="scroll">
              <table className="ptable">
                <thead>
                  <tr>
                    <th>Vault</th>
                    <th>Position</th>
                    <th>Worth now</th>
                    <th>Unlocks</th>
                    <th>Can read it</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([id, p]) => {
                    const vt = VAULTS[Number(id)];
                    const q = exitQuote(vt, p.principal, clock - p.lastDepositAt, !reserveShort);
                    const lock = exitCheck(p.lastDepositAt, vt.lockSeconds, clock);
                    return (
                      <tr key={id}>
                        <td>
                          <button type="button" className="lnk" onClick={() => open(vt.id)}>
                            {vt.name}
                          </button>
                        </td>
                        <td>{shown ? amt(p.principal) : "••••••"}</td>
                        <td>{shown ? amt(q.payout) : "••••••"}</td>
                        <td>{lock ? date(p.lastDepositAt + vt.lockSeconds) : "Now"}</td>
                        <td>{vt.auditor ? `You, ${vt.auditor.label}` : "You"}</td>
                        <td>
                          <button type="button" className="btn sm" onClick={() => exit(vt)}>
                            Exit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {!live && (
          <section className="card fcard" aria-label="Activity">
            <h3 className="ct">Activity and refusals</h3>
            {log.length === 0 ? (
              <p className="hint">Nothing yet. Every deposit, exit and refusal shows here.</p>
            ) : (
              <div className="scroll">
                <table className="ptable">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Vault</th>
                      <th>Tried</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {log.map((e, i) => (
                      <tr key={log.length - i}>
                        <td>{date(e.at)}</td>
                        <td>{e.vault}</td>
                        <td>{e.what}</td>
                        <td className={e.ok ? "yes" : "no"}>{e.result}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  // ---- evidence
  if (view === "evidence") {
    const refusals: [string, string, boolean, string][] = [
      ["Deposit into a paused vault", "Reverts: VaultPaused", false, "Everyone"],
      ["Deposit without approval", "Reverts: NotEligible", false, "Everyone"],
      ["Deposit more than you hold", "Goes through, moves 0", false, "Only you"],
      ["Deposit under the minimum", "Goes through, all sent back", false, "Only you"],
      ["Deposit over the 1,000,000 cap", "Goes through, moves 0", false, "Only you"],
      ["Exit before the lock ends", "Reverts: Locked(until)", false, "Everyone"],
      ["Exit with no position", "Reverts: NoPosition", false, "Everyone"],
      ["Stranger or curator decrypts your position", "Refused by the ACL", false, "Tested"],
      ["Stranger decrypts your entry-check result", "Refused by the ACL", false, "Tested"],
      ["Curator pauses, then you exit", "Exit works", true, "Tested"],
    ];
    return (
      <div className="stack">
        <section className="card fcard">
          <h3 className="ct">What is real</h3>
          <div className="scroll">
            <table className="ptable">
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Contract KalyptraYieldGate</td>
                  <td>TEST: 11 tests pass on the fhevm mock</td>
                </tr>
                <tr>
                  <td>On BSC testnet</td>
                  <td>PLANNED: not deployed yet</td>
                </tr>
                <tr>
                  <td>This app in Sample mode</td>
                  <td>MOCK: the contract's checks and maths, run in your browser</td>
                </tr>
                <tr>
                  <td>Hestia, Ploutos, Hermes</td>
                  <td>MOCK strategies: nothing is invested, the APY is simulated</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <section className="card fcard">
          <h3 className="ct">Who can read what</h3>
          <AclTable />
        </section>
        <section className="card fcard">
          <h3 className="ct">Refusals, and who learns about them</h3>
          <div className="scroll">
            <table className="ptable">
              <thead>
                <tr>
                  <th>Try</th>
                  <th>Result</th>
                  <th>Who learns it</th>
                </tr>
              </thead>
              <tbody>
                {refusals.map(([t, r, ok, w]) => (
                  <tr key={t}>
                    <td>{t}</td>
                    <td className={ok ? "yes" : "no"}>{r}</td>
                    <td>{w}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">
            The checks on the amount can't revert: a revert would tell everyone the amount was too small or too big.
          </p>
        </section>
        <section className="card fcard">
          <h3 className="ct">Limits</h3>
          <ul className="bul">
            <li>Deposit and exit times and your address are public. Someone watching can link your shield to your deposit.</li>
            <li>
              Zama's Confidential Vault batches deposits and decrypts only the batch total. This one keeps each position encrypted
              but does not batch.
            </li>
            <li>An auditor's access is permanent once granted. You see who it is before you deposit.</li>
            <li>Position cap: {fromBaseUnits(MAX_POSITION)} cUSDC. Testnet only, unaudited.</li>
          </ul>
          <p className="hint">
            Source and tests: contracts/contracts/KalyptraYieldGate.sol, contracts/test/KalyptraYieldGate.ts, docs/YIELD_GATE.md.
          </p>
        </section>
      </div>
    );
  }

  // ---- vaults: detail
  const v = openId === null ? null : VAULTS[openId];
  if (v) {
    const lastChecks = last && last.vault === v.name ? last.checks : undefined;
    const preview = parsed.ok ? runDeposit(v, state(v), parsed.value).checks : [];
    const allChecks = runDeposit(v, { paused: false, eligible: true, balance: MAX_POSITION, position: 0n }, v.minTicket).checks;
    return (
      <Detail
        v={v}
        level={level}
        setLevel={setLevel}
        back={() => setOpenId(null)}
        depositors={live ? null : (depositors[v.id] ?? 0)}
        action={actionPanel(v)}
        checks={
          live ? (
            <ChecksTable checks={allChecks} pro={false} pending />
          ) : (
            <>
              <ChecksTable checks={lastChecks ?? preview} pro={pro} />
              <p className="hint">{lastChecks ? "Result of your last try." : "Preview for the amount you typed."}</p>
            </>
          )
        }
      />
    );
  }

  // ---- vaults: catalogue
  return (
    <div className="stack">
      <div className="vtop">
        <div className="stats">
          <Stat k="Vaults">{VAULTS.length}</Stat>
          <Stat k="Strategies">Mock</Stat>
          <Stat k="Amounts">Encrypted</Stat>
          <Stat k="Your vaults">{live ? "-" : Object.keys(positions).length}</Stat>
        </div>
        <LevelSwitch level={level} setLevel={setLevel} />
      </div>
      {live && (
        <p className="st warn">Live mode: these are the real terms, but the vault is not on BSC testnet yet. Sample runs the whole flow.</p>
      )}
      <Catalogue level={level} open={open} positions={live ? {} : positions} live={live} />
    </div>
  );
}
