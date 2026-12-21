// Kalyptra vaults. Three pages: Vaults (catalogue, then one vault with one
// action), Portfolio and Evidence. Simple mode shows what most people need;
// Pro adds the checks' details, the maths, the commitment and error names.
//
// Sample mode runs every check and all the maths of KalyptraYieldGate in the
// browser (lib/vaults.ts, tested against the contract's numbers). Live mode
// talks to the deployed gate on BSC testnet (components/LiveGate.tsx).
import { useEffect, useState, type ReactNode } from "react";

import { fromBaseUnits, parseUsdcAmount } from "../lib/csv";
import {
  MAX_POSITION,
  VAULTS,
  exitCheck,
  exitQuote,
  lockLabel,
  minApyCheck,
  pct,
  quote,
  runDeposit,
  strategyCommitment,
  type Check,
  type VaultTerms,
} from "../lib/vaults";
import { AmountField, I, More, Sheet } from "./ui";
import { AddrLink, LiveDepositSheet, LiveExitSheet, LivePortfolio, TxLink, useGateVaults } from "./LiveGate";
import { GATE_ADDRESS } from "../lib/config";
import { GATE_EVIDENCE } from "../lib/gate-evidence";
import { VENUS_MARKETS, venusSupplyApyPct } from "../lib/venus";
import { createPublicClient, http, parseAbi } from "viem";

export type VaultView = "vaults" | "portfolio" | "evidence";
type Level = "simple" | "pro";
type Filter = "all" | "open" | "approved" | "low";
type Position = { principal: bigint; lastDepositAt: number };
type Event = { at: number; vault: string; what: string; result: string; ok: boolean; checks?: Check[] };

const DAY = 86_400;
/** Greek monograms, in place of token icons. */
const MONO: Record<number, string> = { 0: "ΕΣ", 1: "ΠΛ", 2: "ΕΡ" };
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;
const amt = (v: bigint) => `${fromBaseUnits(v)} cUSDC`;
const date = (s: number) => new Date(s * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const HIDDEN = "••••••";
const when = (s: number) =>
  new Date(s * 1000).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
const maskAmounts = (text: string, shown: boolean) => (shown ? text : text.replace(/[\d,]+(?:\.\d+)? cUSDC/g, "•••••• cUSDC"));
const REPO = "https://github.com/kaizen-builds/kalyptra/blob/hero-trust";

// ------------------------------------------------------------ small parts

type Art = "temple" | "profile" | "nike";
/** Light art sits on paper, dark art on its own dark ground. */
const TONE: Record<Art, "light" | "dark"> = { temple: "light", nike: "light", profile: "dark" };

function Hero({
  title,
  sub,
  chips,
  right,
  art,
  children,
}: {
  title: ReactNode;
  sub: string;
  chips?: string[];
  right?: ReactNode;
  art: Art;
  children?: ReactNode;
}) {
  return (
    <section className={`hero t-${TONE[art]} a-${art}`}>
      <div className="hero-art" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}art/${art}.webp)` }} aria-hidden="true" />
      <div className="wrap">
        <div className="hero-top">
          <h1>{title}</h1>
          {right}
        </div>
        <p>{sub}</p>
        {chips && (
          <ul className="hchips">
            {chips.map((c) => (
              <li key={c}>
                <i className="dot" aria-hidden="true" />
                {c}
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
    </section>
  );
}

function Mono({ id }: { id: number }) {
  return (
    <span className="mono-g" aria-hidden="true">
      {MONO[id]}
    </span>
  );
}

function RiskTag({ risk }: { risk: VaultTerms["risk"] }) {
  return <span className={`risk r-${risk.toLowerCase()}`}>{risk}</span>;
}

function LevelSwitch({ level, setLevel, dark }: { level: Level; setLevel: (l: Level) => void; dark?: boolean }) {
  return (
    <div className={`seg lvl${dark ? " dark" : ""}`} role="group" aria-label="Detail level">
      <button type="button" aria-pressed={level === "simple"} onClick={() => setLevel("simple")}>
        Simple
      </button>
      <button type="button" aria-pressed={level === "pro"} onClick={() => setLevel("pro")}>
        Pro
      </button>
    </div>
  );
}

function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { v: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="dtabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.v} type="button" role="tab" aria-selected={value === t.v} onClick={() => onChange(t.v)}>
          {t.label}
        </button>
      ))}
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
  const rows: [string, string][] = [
    ["Deposit amount, position, yield, payout", reader],
    ["Result of the encrypted entry checks", "You only"],
    ["Reserve and fees collected", "The curator"],
    ["Strategy weights", "The curator and who they share it with. On chain: a hash"],
    ["That you deposited or exited, and when", "Everyone"],
    ["Depositor count, terms, approved list, auditor", "Everyone"],
    ["Shield and unshield amounts (getting cUSDC in and out)", "Everyone"],
  ];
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
          {rows.map(([d, w]) => (
            <tr key={d}>
              <td>{d}</td>
              <td>{w}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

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
      <p className="hint">Paste a strategy document you were given. The app does not ship the hidden weights or salt in its copy.</p>
      {got && (
        <p className={got === commitment ? "status ok" : "err"}>
          {got === commitment ? "Matches the commitment." : `Does not match. This document hashes to ${short(got)}.`}
        </p>
      )}
      <p className="hint">A real curator shares the document privately with the auditor. Anyone with the document can check it against this hash.</p>
    </div>
  );
}

/** A two-tier vault card: name and APY on top, the key terms in a strip below. */
function VaultCard({ v, pro: _pro, inVault, onOpen }: { v: VaultTerms; pro: boolean; inVault: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="vc" onClick={onOpen} aria-label={`Open ${v.name}`}>
      <span className="vc-top">
        <span className="vc-name">
          <Mono id={v.id} />
          <b>{v.name}</b>
          <span className="chip smp">Mock</span>
          {inVault && <span className="chip">You're in</span>}
        </span>
        <span className="vc-apy sim">
          <em>Simulated</em>
          <b>
            {pct(v.apyBps)} <small>APY</small>
          </b>
        </span>
      </span>
      <span className="vc-strip">
        <span>
          Risk · <RiskTag risk={v.risk} />
          <i />
          Lock · <b>{lockLabel(v.lockSeconds)}</b>
          <i />
          Fees in/out · <b>{pct(v.entryFeeBps)} / {pct(v.exitFeeBps)}</b>
        </span>
        <span>
          Min · <b>{fromBaseUnits(v.minTicket)} cUSDC</b>
          <i />
          Auditor · <b>{v.auditor ? "Named, permanent" : "None"}</b>
          <i />
          <b>{v.gated ? "Approved only" : "Open to all"}</b>
        </span>
      </span>
    </button>
  );
}

/** Live read-only Venus testnet market state. No supply is claimed. */
function VenusReads() {
  const [rows, setRows] = useState<{ symbol: string; apy: string; cash: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const client = createPublicClient({ transport: http("https://bsc-testnet-rpc.publicnode.com") });
        const abi = parseAbi(["function supplyRatePerBlock() view returns (uint256)", "function getCash() view returns (uint256)"]);
        const out = await Promise.all(VENUS_MARKETS.map(async (m) => {
          const [rate, cash] = await Promise.all([
            client.readContract({ address: m.address, abi, functionName: "supplyRatePerBlock" }),
            client.readContract({ address: m.address, abi, functionName: "getCash" }),
          ]);
          return { symbol: m.symbol, apy: `${venusSupplyApyPct(rate).toFixed(4)}%`, cash: String(cash) };
        }));
        if (live) setRows(out);
      } catch { if (live) setRows([]); }
    })();
    return () => { live = false; };
  }, []);
  return (
    <>
      <p className="hint">
        Venus BSC testnet markets are read live below. Kalyptra does not supply to them yet, so vault strategies stay mock
        and APY stays simulated. Lista Earn has zero vaults on BSC testnet. Lista exposure on testnet is only through Venus
        markets vslisBNB and vlisUSD. Base supply rate only, no boosted rate. Verified listed and mint not paused on 21 Dec 2026.
      </p>
      <div className="scroll"><table className="ptable"><thead><tr><th>Venus market</th><th>Underlying</th><th>Live base supply APY</th><th>Cash (raw)</th></tr></thead>
      <tbody>{VENUS_MARKETS.map((m, i) => (
        <tr key={m.symbol}><td><AddrLink address={m.address} label={m.symbol} /></td><td>{m.underlying}</td>
        <td>{rows === null ? "reading…" : rows[i] ? rows[i].apy : "RPC read failed, no number invented"}</td>
        <td>{rows?.[i] ? rows[i].cash : "…"}</td></tr>))}
      </tbody></table></div>
    </>
  );
}

// ------------------------------------------------------------------ app

export function VaultsApp({
  view,
  live,
  go,
  goSample,
}: {
  view: VaultView;
  live: boolean;
  go: (v: VaultView) => void;
  goSample?: () => void;
}) {
  const [level, setLevel] = useState<Level>("simple");
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<number | null>(() => {
    const m = typeof window !== "undefined" ? window.location.hash.match(/^#\/vault\/(\d+)$/) : null;
    return m && VAULTS[Number(m[1])] ? Number(m[1]) : null;
  });
  const [tab, setTab] = useState<"checks" | "strategy" | "privacy" | "terms">("checks");
  const [sheet, setSheet] = useState<"deposit" | "exit" | null>(null);
  const [ptab, setPtab] = useState<"active" | "past">("active");
  const [etab, setEtab] = useState<"status" | "acl" | "refusals" | "limits">("status");
  // Sample state, persisted in this browser so refresh keeps positions and
  // activity. Starts with a sample private balance, as if already shielded.
  const saved = (() => {
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem("kal.sample.v2") : null;
      return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    } catch { return null; }
  })();
  const [priv, setPriv] = useState(() => (saved?.priv ? BigInt(saved.priv as string) : 4_280_000_000n));
  const [positions, setPositions] = useState<Record<number, Position>>(() =>
    saved?.positions
      ? Object.fromEntries(Object.entries(saved.positions as Record<string, { principal: string; lastDepositAt: number }>).map(([k, p]) => [k, { principal: BigInt(p.principal), lastDepositAt: p.lastDepositAt }]))
      : {},
  );
  const [depositors, setDepositors] = useState<Record<number, number>>(() => (saved?.depositors as Record<number, number>) ?? { 0: 14, 1: 6, 2: 3 });
  const [eligible, setEligible] = useState<Record<number, boolean>>(() => (saved?.eligible as Record<number, boolean>) ?? {});
  const [paused, setPaused] = useState<Record<number, boolean>>(() => (saved?.paused as Record<number, boolean>) ?? {});
  const [reserveShort, setReserveShort] = useState(() => !!saved?.reserveShort);
  const [clock, setClock] = useState(() => (saved?.clock as number) ?? Math.floor(Date.now() / 1000));
  const [shown, setShown] = useState(false);
  const [log, setLog] = useState<Event[]>(() => (saved?.log as Event[]) ?? []);
  const [amount, setAmount] = useState("500");
  const [minApy, setMinApy] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [last, setLast] = useState<Event | null>(null);
  useEffect(() => {
    try {
      window.localStorage.setItem("kal.sample.v2", JSON.stringify({
        priv: String(priv),
        positions: Object.fromEntries(Object.entries(positions).map(([k, p]) => [k, { principal: String(p.principal), lastDepositAt: p.lastDepositAt }])),
        depositors, eligible, paused, reserveShort, clock, log,
      }));
    } catch { /* private mode */ }
  }, [priv, positions, depositors, eligible, paused, reserveShort, clock, log]);
  // Revealed amounts re-mask on their own.
  useEffect(() => {
    if (!shown) return;
    const id = window.setTimeout(() => setShown(false), 30_000);
    return () => window.clearTimeout(id);
  }, [shown]);
  // Hash routes: #/vaults, #/vault/:id, #/portfolio, #/evidence survive refresh.
  useEffect(() => {
    const onHash = () => {
      const m = window.location.hash.match(/^#\/vault\/(\d+)$/);
      if (m && VAULTS[Number(m[1])]) { setOpenId(Number(m[1])); go("vaults"); }
      else if (window.location.hash === "#/vaults") { setOpenId(null); go("vaults"); }
      else if (window.location.hash === "#/portfolio") go("portfolio");
      else if (window.location.hash === "#/evidence") go("evidence");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const parsed = parseUsdcAmount(amount);
  const pro = level === "pro";
  const gateVaults = useGateVaults();

  const add = (e: Event) => {
    setLog((l) => [e, ...l].slice(0, 30));
    setLast(e);
  };
  const open = (id: number) => {
    setOpenId(id);
    setLast(null);
    setDone(null);
    setConfirming(false);
    setTab("checks");
    setAmount(fromBaseUnits(VAULTS[id].minTicket));
    if (window.location.hash !== `#/vault/${id}`) window.location.hash = `#/vault/${id}`;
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
    const minBps = Math.round((parseFloat(minApy) || 0) * 100);
    const apyRefusal = minApyCheck(v.apyBps, minBps);
    if (apyRefusal) {
      setConfirming(false);
      return add({ at: clock, vault: v.name, what: "Deposit", result: `Refused: ${apyRefusal.error}. ${apyRefusal.plain} Receipt: minimum ${(minBps / 100).toFixed(2)}%, vault simulated ${pct(v.apyBps)}, sample clock ${when(clock)}.`, ok: false });
    }
    const pos = positions[v.id];
    const r = runDeposit(v, state(v), parsed.value);
    if (r.reverted) {
      return add({ at: clock, vault: v.name, what: "Deposit", result: `Refused: ${r.reverted.error}. ${r.reverted.plain}`, ok: false, checks: r.checks });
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
    setConfirming(false);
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

  const resultLine = (v: VaultTerms) =>
    last && last.vault === v.name ? (
      <p className={last.ok ? "status ok" : "err"} role="status">
        {pro ? last.result : last.result.replace(/^Refused: \w+(\([^)]*\))?\. /, "Refused. ")}
      </p>
    ) : null;

  const clockBar = (
    <div className="clockbar">
      <span>Sample clock · {date(clock)}</span>
      <button type="button" className="btn sm" onClick={() => { setClock(clock + DAY); setLast(null); }}>
        +1 day
      </button>
      <button type="button" className="btn sm" onClick={() => { setClock(clock + 30 * DAY); setLast(null); }}>
        +30 days
      </button>
    </div>
  );

  // ================================================================ portfolio
  if (view === "portfolio" && live) {
    return (
      <>
        <Hero
          art="profile"
          title={
            <>
              Your positions,
              <br />
              encrypted.
            </>
          }
          sub="On BNB Chain testnet. Amounts are encrypted. Only you, and a vault named auditor where one is set, can read them. Auditor access is permanent."
        />
        <LivePortfolio go={go} open={open} goSample={goSample} />
      </>
    );
  }
  if (view === "portfolio") {
    const rows = live ? [] : Object.entries(positions).map(([id, p]) => ({ v: VAULTS[Number(id)], p }));
    const total = rows.reduce((s, r) => s + r.p.principal, 0n);
    const worth = rows.reduce((s, r) => s + exitQuote(r.v, r.p.principal, clock - r.p.lastDepositAt, !reserveShort).payout, 0n);
    const show = (x: bigint) => (live ? "-" : shown ? amt(x) : HIDDEN);
    const past = log.filter((e) => e.what === "Exit" && e.ok);
    return (
      <>
        <Hero
          art="profile"
          title={
            <>
              Your positions,
              <br />
              encrypted.
            </>
          }
          sub="Sample account. Amounts are hidden until you reveal them, and they re-mask after 30 seconds. A named auditor can also read auditor vault positions, permanently."
          right={
            !live && (
              <button type="button" className="hbtn" onClick={() => setShown(!shown)}>
                <I n="eye" />
                {shown ? "Hide" : "Reveal"}
              </button>
            )
          }
        >
          <div className="psum">
            <div className="psum-h">Portfolio summary</div>
            <div>
              <span>Positions</span>
              <b>{rows.length}</b>
            </div>
            <div>
              <span>Position value</span>
              <b>{show(total)}</b>
            </div>
            <div>
              <span>Private balance</span>
              <b>{show(priv)}</b>
            </div>
            <div>
              <span>Worth at exit, after locks</span>
              <b className="g">{show(worth)}</b>
            </div>
          </div>
        </Hero>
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
            {!live && clockBar}
          </div>
          {ptab === "active" ? (
            rows.length === 0 ? (
              <section className="card empty" aria-label="Your vaults">
                <h3>No active positions</h3>
                <p>Pick a vault to see your position here.</p>
                <button type="button" className="btn primary sm" onClick={() => go("vaults")}>
                  Browse vaults
                </button>
              </section>
            ) : (
              <section className="vlist" aria-label="Your vaults">
                {rows.map(({ v, p }) => {
                  const q = exitQuote(v, p.principal, clock - p.lastDepositAt, !reserveShort);
                  const lock = exitCheck(p.lastDepositAt, v.lockSeconds, clock);
                  return (
                    <div key={v.id} className="vc static">
                      <span className="vc-top">
                        <span className="vc-name">
                          <Mono id={v.id} />
                          <button type="button" className="lnk" onClick={() => open(v.id)}>
                            <b>{v.name}</b>
                          </button>
                        </span>
                        <span className="vc-apy">
                          <small>{lock ? "Worth after unlock" : "Worth now"}</small>
                          <b data-testid="worth">{shown ? amt(q.payout) : HIDDEN}</b>
                        </span>
                      </span>
                      <span className="vc-strip">
                        <span>
                          Position · <b data-testid="position">{shown ? amt(p.principal) : HIDDEN}</b>
                          <i />
                          Unlocks · <b>{lock ? when(p.lastDepositAt + v.lockSeconds) : "Now"}</b>
                          <i />
                          Can read · <b>{v.auditor ? `You, ${v.auditor.label}` : "You"}</b>
                        </span>
                        <span>
                          <button type="button" className="btn sm" disabled={!!lock} title={lock ? `Locked until ${when(p.lastDepositAt + v.lockSeconds)}` : undefined} onClick={() => { setConfirming(true); open(v.id); setSheet("exit"); }}>
                            {lock ? `Locked until ${date(p.lastDepositAt + v.lockSeconds)}` : "Exit"}
                          </button>
                        </span>
                      </span>
                    </div>
                  );
                })}
              </section>
            )
          ) : past.length === 0 ? (
            <section className="card empty">
              <h3>No past positions</h3>
              <p>Vaults you exit show here.</p>
            </section>
          ) : (
            <section className="vlist">
              {past.map((e, i) => (
                <div key={i} className="card pastrow">
                  <b>{e.vault}</b> <span>{date(e.at)}</span>
                  <p className="yes">{maskAmounts(e.result, shown)}</p>
                </div>
              ))}
            </section>
          )}
          {!live && (
            <section className="card fcard" aria-label="Activity">
              <h3 className="ct">Activity and refusals</h3>
              <p className="hint">Sample activity is saved in this browser. Amounts stay masked until you reveal them.</p>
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
                          <td className={e.ok ? "yes" : "no"}>{maskAmounts(e.result, shown)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </>
    );
  }

  // ================================================================= evidence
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
      <>
        <Hero
          art="nike"
          title={
            <>
              What is real,
              <br />
              and what is not.
            </>
          }
          sub="Tested, mocked or planned. Who can read what. Every refusal, and who learns about it."
          chips={["Live on BNB testnet", "11 contract tests", "Mock strategies"]}
        />
        <div className="wrap stack">
          <Tabs
            label="Evidence"
            value={etab}
            onChange={setEtab}
            tabs={[
              { v: "status", label: "Status" },
              { v: "acl", label: "Who reads what" },
              { v: "refusals", label: "Refusals" },
              { v: "limits", label: "Limits" },
            ]}
          />
          <section className="card fcard">
            {etab === "status" && (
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
                      <td>
                        LIVE on BNB testnet: <AddrLink address={GATE_ADDRESS} /> ·{" "}
                        <TxLink hash={GATE_EVIDENCE.deployTx} label="deploy tx" /> · 11 tests pass on the fhevm mock
                      </td>
                    </tr>
                    <tr>
                      <td>Vaults Hestia, Ploutos, Hermes</td>
                      <td>
                        LIVE: created and reserves funded on chain.{" "}
                        {GATE_EVIDENCE.vaults.map((x) => (
                          <span key={x.name}>
                            {x.name} <TxLink hash={x.createTx} label="create" /> / <TxLink hash={x.reserveTx} label="reserve" />.{" "}
                          </span>
                        ))}
                      </td>
                    </tr>
                    <tr>
                      <td>Fresh-wallet proof run</td>
                      <td>
                        LIVE: deposits, refusals, auditor read and a full exit, all real chain-97 transactions. See
                        Refusals, and the <a href={`${REPO}/contracts/deployments/yield-gate.json`} target="_blank" rel="noreferrer">deployment record on GitHub</a>.
                        Three catalogue vaults, plus Dokime, a 2-minute-lock proof vault that is not in the catalogue.
                      </td>
                    </tr>
                    <tr>
                      <td>This app in Sample mode</td>
                      <td>MOCK: the contract's checks and maths, run in your browser</td>
                    </tr>
                    <tr>
                      <td>Hestia, Ploutos, Hermes</td>
                      <td>MOCK strategies: nothing is invested, the APY is simulated</td>
                    </tr>
                    <tr>
                      <td>Venus and Lista route</td>
                      <td>READ ONLY on BSC testnet. No curator supply or redeem yet, so no live yield claim.<VenusReads /></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
            {etab === "acl" && <AclTable />}
            {etab === "refusals" && (
              <>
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
                <p className="hint" style={{ marginTop: 12 }}>
                  The checks on the amount can't revert: a revert would tell everyone the amount was too small or too big.
                  Auditor and curator decrypt reads leave no transaction, so those two rows link to the gate contract and the
                  deployment record instead of a tx: <AddrLink address={GATE_ADDRESS} label="gate contract" /> ·{" "}
                  <a href={`${REPO}/contracts/deployments/yield-gate.json`} target="_blank" rel="noreferrer">proof record</a>.
                </p>
                <h3 className="sub-h">Proved on chain, 20 Dec 2026</h3>
                <ul className="bul">
                  {GATE_EVIDENCE.proof.map((x) => (
                    <li key={x.step}>
                      {x.detail} {x.tx && <TxLink hash={x.tx} />}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {etab === "limits" && (
              <>
                <ul className="bul">
                  <li>Deposit and exit times and your address are public. Someone watching can link your shield to your deposit.</li>
                  <li>
                    Zama's Confidential Vault batches deposits and decrypts only the batch total. This one keeps each position
                    encrypted but does not batch.
                  </li>
                  <li>Named auditor access is set at vault creation and is permanent. It cannot be taken back and does not expire. Expiring auditor access is roadmap only. You see the auditor address before you deposit.</li>
                  <li>Shielding exactly your deposit amount can reveal it by inference, because shield amounts are public. Shield a different amount, or shield earlier.</li>
                  <li>Position cap: {fromBaseUnits(MAX_POSITION)} cUSDC. Testnet only, unaudited.</li>
                </ul>
                <p className="hint">
                  Source and tests:{" "}
                  <a href={`${REPO}/contracts/contracts/KalyptraYieldGate.sol`} target="_blank" rel="noreferrer">KalyptraYieldGate.sol</a>,{" "}
                  <a href={`${REPO}/contracts/test/KalyptraYieldGate.ts`} target="_blank" rel="noreferrer">gate tests</a>,{" "}
                  <a href={`${REPO}/docs/YIELD_GATE.md`} target="_blank" rel="noreferrer">YIELD_GATE.md</a>.
                </p>
              </>
            )}
          </section>
        </div>
      </>
    );
  }

  // ==================================================================== detail
  const v = openId === null ? null : VAULTS[openId];
  if (v) {
    const p = live ? undefined : positions[v.id];
    const lastChecks = last && last.vault === v.name ? last.checks : undefined;
    const preview = parsed.ok ? runDeposit(v, state(v), parsed.value).checks : [];
    const allChecks = runDeposit(v, { paused: false, eligible: true, balance: MAX_POSITION, position: 0n }, v.minTicket).checks;
    const q = parsed.ok ? quote(v, parsed.value, 0) : null;
    const lock = p ? exitCheck(p.lastDepositAt, v.lockSeconds, clock) : null;
    const xq = p ? exitQuote(v, p.principal, clock - p.lastDepositAt, !reserveShort) : null;
    const stats: [string, ReactNode][] = [
      ["Simulated APY", <span className="g">{pct(v.apyBps)}</span>],
      ["Risk", <RiskTag risk={v.risk} />],
      ["Lock", lockLabel(v.lockSeconds)],
      ["Fees in / out", `${pct(v.entryFeeBps)} / ${pct(v.exitFeeBps)}`],
      ["Min. deposit", `${fromBaseUnits(v.minTicket)} cUSDC`],
      ["Entry", v.gated ? "Approved only" : "Open to all"],
      [live ? "Depositors (on-chain)" : "Depositors (sample)", live ? (gateVaults[v.id] ? String(gateVaults[v.id]!.depositors) : "…") : String(depositors[v.id] ?? 0)],
      ["Auditor", v.auditor ? `${v.auditor.label}, permanent` : "None"],
      ["Curator", live ? (gateVaults[v.id] ? `${gateVaults[v.id]!.curator.slice(0, 6)}…${gateVaults[v.id]!.curator.slice(-4)}` : "…") : "Sample curator"],
      ["Position cap", `${fromBaseUnits(MAX_POSITION)} cUSDC`],
      ["Reserve seeded", `${fromBaseUnits(v.reserveSeeded)} cUSDC, live value encrypted`],
      ["Your position", live ? "encrypted" : p ? (shown ? amt(p.principal) : HIDDEN) : "None"],
    ];
    return (
      <>
        <section className="dbar">
          <div className="wrap">
            <div className="dbar-top">
              <button type="button" className="back" aria-label="All vaults" onClick={() => { setOpenId(null); setLast(null); window.location.hash = "#/vaults"; }}>
                ←
              </button>
              <span className="vpill">
                <Mono id={v.id} />
                <b>{v.name}</b>
              </span>
              <span className="chip smp">Mock strategy</span>
              <LevelSwitch level={level} setLevel={setLevel} />
            </div>
            <div className="dstats">
              {stats.map(([k, val]) => (
                <div key={k}>
                  <span>{k}</span>
                  <b>{val}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <div className="wrap stack dpage">
          <p className="hint">{v.tagline} {live && "Live on BNB testnet. Deposits and exits are real testnet transactions."}</p>
          <Tabs
            label="Vault details"
            value={tab}
            onChange={setTab}
            tabs={[
              { v: "checks", label: "Entry checks" },
              { v: "strategy", label: "Strategy" },
              { v: "privacy", label: "Who can read" },
              { v: "terms", label: "Exit & risks" },
            ]}
          />
          <section className="card fcard">
            {tab === "checks" && (
              <>
                <p className="hint">
                  Two checks are public and stop the transaction. Three run on the encrypted amount. They can't stop it without
                  revealing the amount, so a failed one moves 0 or sends it straight back. Only you can decrypt their result.
                </p>
                {live ? (
                  <ChecksTable checks={allChecks} pro={false} pending />
                ) : (
                  <>
                    <ChecksTable checks={lastChecks ?? preview} pro={pro} />
                    <p className="hint" style={{ marginTop: 10 }}>
                      {lastChecks ? "Result of your last try." : `Preview for ${parsed.ok ? amt(parsed.value) : "the amount you type"}.`}
                    </p>
                  </>
                )}
              </>
            )}
            {tab === "strategy" && (
              <>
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
              </>
            )}
            {tab === "privacy" && (
              <>
                <p className="hint">
                  {v.auditor
                    ? `${v.auditor.label} (${v.auditor.address}) can read positions in this vault. Access was set when the vault was created and cannot be taken back. Depositing is consent to that reader.`
                    : "No auditor is named on this vault. Only you can read your position."}{" "}
                  Shield and unshield amounts, your address and timing are public. Shielding exactly your deposit amount can reveal it by inference. Shield a different amount, or shield earlier.
                </p>
                <AclTable v={v} />
              </>
            )}
            {tab === "terms" && (
              <>
                <p className="hint">
                  Exit takes your whole position and its simulated yield, minus the {pct(v.exitFeeBps)} exit fee, after the{" "}
                  {lockLabel(v.lockSeconds)} lock. Exit before the lock ends is refused. Exit after the lock is never blocked. A short
                  reserve pays principal and 0 yield, never part.
                </p>
                <h3 className="sub-h">How the simulated APY works</h3>
                <ul className="bul">
                  <li>Yield = your position × {pct(v.apyBps)} × days since your last deposit ÷ 365, capped at one year.</li>
                  <li>Nothing is invested. Yield is paid from a reserve the curator funds up front.</li>
                  <li>If the reserve can't cover your yield, you get your position back with 0 yield, minus the exit fee.</li>
                  <li>The reserve is encrypted. Only the curator can read it.</li>
                  <li>
                    Total deposits (TVL) are not published. Each position is encrypted, so the vault shows only how many wallets
                    deposited.
                  </li>
                </ul>
                <ul className="bul">
                  {v.risks.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
          {pro && !live && (
            <More label="Curator controls (sample)">
              <label className="chk">
                <input type="checkbox" checked={!!paused[v.id]} onChange={(e) => setPaused({ ...paused, [v.id]: e.target.checked })} />{" "}
                Pause new deposits
              </label>
              <label className="chk">
                <input type="checkbox" checked={reserveShort} onChange={(e) => setReserveShort(e.target.checked)} /> Reserve runs short
              </label>
              {clockBar}
            </More>
          )}
        </div>

        <div className="actbar">
          <button type="button" className="act-in" onClick={() => { setSheet("deposit"); setLast(null); setDone(null); setConfirming(false); }}>
            Deposit
          </button>
          <button type="button" className="act-out" onClick={() => { setSheet("exit"); setLast(null); setDone(null); setConfirming(false); }}>
            Exit
          </button>
        </div>

        {sheet && (
          <Sheet title={`${sheet === "deposit" ? "Deposit into" : "Exit"} ${v.name}`} onClose={() => { setSheet(null); setLast(null); setConfirming(false); }}>
            {live ? (
              sheet === "deposit" ? (
                <LiveDepositSheet v={v} goSample={goSample} />
              ) : (
                <LiveExitSheet v={v} goSample={goSample} />
              )
            ) : sheet === "deposit" ? (
              <>
                <AmountField id="yv-amt" label="Amount" value={amount} onChange={(x) => { setAmount(x); setDone(null); setConfirming(false); setLast(null); }} token="cUSDC">
                  <p className="hint">Sample private balance: {shown ? amt(priv) : "hidden"} (sample starting balance 4,280 cUSDC). Minimum {fromBaseUnits(v.minTicket)} cUSDC. Sample clock {when(clock)}.</p>
                  {!parsed.ok && <p className="err">{parsed.error}</p>}
                </AmountField>
                <div className="f">
                  <label className="lbl" htmlFor="min-apy">Your minimum APY % (optional intent rule)</label>
                  <input id="min-apy" inputMode="decimal" value={minApy} onChange={(e) => { setMinApy(e.target.value); setDone(null); setConfirming(false); }} placeholder={`Vault simulated ${pct(v.apyBps)}`} />
                  <p className="hint">If the vault simulated APY is below your minimum, the deposit is refused before signing, with a receipt in Activity.</p>
                </div>
                {p && (
                  <p className="st warn">Top-up warning: this resets the lock and yield accrual on your whole position. New unlock: {when(clock + v.lockSeconds)}. Yield so far is not paid out.</p>
                )}
                {paused[v.id] && <p className="st warn">This vault is paused by the curator. Deposit is blocked before submission. Exits stay open.</p>}
                {v.gated && !eligible[v.id] && (
                  <div className="egate">
                    <p>Approved wallets only. Yours is not on the list, so deposit is blocked before submission.</p>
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
                {v.auditor ? (
                  <p className="hint">{v.auditor.label} ({v.auditor.address}) can read your position. Access was set at vault creation and cannot be taken back.</p>
                ) : (
                  <p className="hint">No auditor on this vault. Only you can read your position.</p>
                )}
                <p className="hint">Shield warning: shield amounts are public. Shielding exactly this deposit amount can reveal it. Shield a different amount, or shield earlier.</p>
                {q && parsed.ok && (
                  <div className="pv">
                    <Row k="Entry fee">{amt(q.entryFee)}</Row>
                    <Row k="Added to position">{amt(q.position)}</Row>
                    <Row k="Unlocks">{when(clock + v.lockSeconds)}</Row>
                    <Row k="Worth after 30 days">{amt(quote(v, parsed.value, 30 * DAY).payout)}</Row>
                    <Row k="Worth after 1 year">{amt(quote(v, parsed.value, 365 * DAY).payout)}</Row>
                  </div>
                )}
                {q && parsed.ok && quote(v, parsed.value, 365 * DAY).yieldEarned > v.reserveSeeded && (
                  <p className="st warn">Reserve warning: one year of projected yield ({amt(quote(v, parsed.value, 365 * DAY).yieldEarned)}) exceeds the seeded reserve ({amt(v.reserveSeeded)}). If the reserve cannot cover your yield at exit, you get principal with 0 yield, never part.</p>
                )}
                {reserveShort && <p className="st warn">Sample reserve is set short. Exit would pay principal with 0 yield.</p>}
                <ChecksTable checks={preview} pro={pro} />
                {done ? (
                  <p className="status ok" role="status">{done} Change the amount to deposit again.</p>
                ) : confirming ? (
                  <>
                    <p className="hint">Confirm deposit of {parsed.ok ? amt(parsed.value) : ""} into {v.name}. Unlocks {when(clock + v.lockSeconds)}.</p>
                    <button className="btn primary" disabled={!parsed.ok || !!paused[v.id] || (v.gated && !eligible[v.id])} onClick={() => { const ok = preview.every((c) => c.pass) && !minApyCheck(v.apyBps, Math.round((parseFloat(minApy) || 0) * 100)); deposit(v); setConfirming(false); if (ok) setDone("Deposit done."); }}>
                      Confirm deposit into {v.name}
                    </button>
                    <button type="button" className="btn" onClick={() => setConfirming(false)}>Back</button>
                  </>
                ) : (
                  <button className="btn primary" disabled={!parsed.ok || !!paused[v.id] || (v.gated && !eligible[v.id])} onClick={() => setConfirming(true)}>
                    {paused[v.id] ? "Paused, deposit blocked" : v.gated && !eligible[v.id] ? "Not approved, deposit blocked" : `Review deposit into ${v.name}`}
                  </button>
                )}
                {resultLine(v)}
              </>
            ) : (
              <>
                <div className="pv">
                  <Row k="Position">{p ? (shown ? amt(p.principal) : HIDDEN) : "None"}</Row>
                  {p && xq && (
                    <>
                      <Row k="Yield earned (simulated)">{shown ? amt(xq.yieldEarned) : HIDDEN}</Row>
                      <Row k="Yield paid">{shown ? amt(xq.yieldDue) : HIDDEN}</Row>
                      {xq.forfeitedYield > 0n && <Row k="Yield forfeited, reserve short">{shown ? amt(xq.forfeitedYield) : HIDDEN}</Row>}
                      <Row k="Exit fee">{shown ? amt(xq.exitFee) : HIDDEN}</Row>
                      <Row k={lock ? "You get after unlock (estimate)" : "You get now"}>{shown ? amt(xq.payout) : HIDDEN}</Row>
                    </>
                  )}
                  <Row k="Unlocks">{p ? (lock ? when(p.lastDepositAt + v.lockSeconds) : "Unlocked") : "-"}</Row>
                </div>
                {reserveShort && p && xq && (
                  <p className="st warn">Reserve short: payout drops by the full yield. You would forfeit {shown ? amt(xq.forfeitedYield) : "the yield shown after Reveal"} and get principal minus the exit fee. No partial yield is paid.</p>
                )}
                <p className="hint">Exit is all or nothing. The contract has no partial exit. Sample clock {when(clock)}.</p>
                {p && !shown && (
                  <button type="button" className="txt" onClick={() => setShown(true)}>
                    <I n="eye" />
                    Reveal
                  </button>
                )}
                {done ? (
                  <p className="status ok" role="status">{done}</p>
                ) : confirming && p && !lock ? (
                  <>
                    <p className="hint">Confirm exit of your whole {v.name} position.</p>
                    <button className="btn primary" onClick={() => { exit(v); setDone("Exit done."); }}>
                      Confirm exit {v.name}
                    </button>
                    <button type="button" className="btn" onClick={() => setConfirming(false)}>Back</button>
                  </>
                ) : (
                  <button className="btn primary" disabled={!p || !!lock} onClick={() => setConfirming(true)}>
                    {!p ? "No position to exit" : lock ? `Locked until ${when(p.lastDepositAt + v.lockSeconds)}` : `Review exit ${v.name}`}
                  </button>
                )}
                {resultLine(v)}
              </>
            )}
          </Sheet>
        )}
      </>
    );
  }

  // ================================================================= catalogue
  const shownVaults = VAULTS.filter((x) =>
    filter === "open" ? !x.gated : filter === "approved" ? x.gated : filter === "low" ? x.risk === "Low" : true,
  ).sort((a, b) => ({ Low: 0, Medium: 1, High: 2 })[a.risk] - ({ Low: 0, Medium: 1, High: 2 })[b.risk] || a.lockSeconds - b.lockSeconds);
  const filters: { v: Filter; label: string }[] = [
    { v: "all", label: "All" },
    { v: "open", label: "Open to all" },
    { v: "approved", label: "Approved only" },
    { v: "low", label: "Low risk" },
  ];
  return (
    <>
      <Hero
        art="temple"
        title={
          <>
            Earn on money
            <br />
            the public cannot read.
          </>
        }
        sub="Confidential vaults on top of existing markets. Liquidity stays where it is. Positions stay encrypted. BNB testnet, mock strategies, simulated APY. Named auditor vaults say so before you deposit."
        chips={["Amount encrypted", "Strategy weights hidden", "Exit after lock", "Shield amount is public"]}
      />
      <div className="wrap">
        <div className="sec-l">Vaults · lowest risk first · {live ? "on-chain counts" : "sample counts"}</div>
        <div className="pills" role="tablist" aria-label="Filter vaults">
          {filters.map((f) => (
            <button key={f.v} type="button" role="tab" aria-selected={filter === f.v} onClick={() => setFilter(f.v)}>
              {f.label}
            </button>
          ))}
        </div>
        <section className="vlist" aria-label="Vaults">
          {shownVaults.map((x) => (
            <VaultCard key={x.id} v={x} pro={pro} inVault={!live && !!positions[x.id]} onOpen={() => open(x.id)} />
          ))}
        </section>
        <p className="hint vnote">
          Every strategy is a mock. Nothing is invested. The APY is paid from a reserve the curator funds. Amounts and positions
          are encrypted. That you deposited, and when, is public. Exit before the lock ends is refused. Exit after the lock is
          never blocked.
        </p>
      </div>
    </>
  );
}
