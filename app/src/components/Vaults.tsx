// Lattice vaults. Three pages: Vaults (catalogue, then one vault with one
// action), Portfolio and Evidence. Simple mode shows what most people need;
// Pro adds the checks' details, the maths, the commitment and error names.
//
// Sample mode runs every check and all the maths of the vault contract in the
// browser (lib/vaults.ts, tested against the contract's numbers). Live mode
// talks to the deployed gate on BSC testnet (components/LiveGate.tsx).
import { SAMPLE_KEY } from "../lib/mode";
import { mark } from "../lib/loop";
import { SAMPLE_USDC, packVenus, unpackVenus, worth as venusWorth, type SampleVenus } from "../lib/sample";
import { SealsIn } from "./SampleBar";
import { VENUS } from "../lib/venus";
import { VenusCard, VenusHolding, VenusPage } from "./Venus";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { fromBaseUnits, parseUsdcAmount } from "../lib/csv";
import {
  MAX_POSITION,
  VAULTS,
  exitCheck,
  exitQuote,
  lockLabel,
  pct,
  quote,
  YEAR,
  runDeposit,
  exitBreakdown,
  strategyCommitment,
  type Check,
  type VaultTerms, MIN_APY_CHOICES, belowMinApy, minApyCheck, readMinApy, validMinApy, depositGuard, reserveWarning, fmt } from "../lib/vaults";
import { unlockLabel, whenTz } from "../lib/time";
import { AuditorName, MaterialTerms, TermsLine, readersText } from "./Terms";
import { AmountField, I, More, Sheet } from "./ui";
import { AddrLink, LiveDepositSheet, LiveExitSheet, LivePortfolio, TxLink, useGateVaults } from "./LiveGate";
import { GATE_ADDRESS } from "../lib/config";
import { DELEGATION, GATE_EVIDENCE, VENUS_TESTNET } from "../lib/gate-evidence";

type SavedSample = {
  priv: string;
  positions: Record<string, { principal: string; lastDepositAt: number }>;
  depositors: Record<number, number>;
  eligible: Record<number, boolean>;
  clock: number;
  log?: Event[];
  minApy?: number;
  venus?: string;
};
function loadSample(): SavedSample | null {
  try {
    const s: SavedSample | null = JSON.parse(sessionStorage.getItem(SAMPLE_KEY) ?? "null");
    // A sample saved before a vault was retired may still hold a position in it.
    if (s) s.positions = Object.fromEntries(Object.entries(s.positions).filter(([id]) => VAULTS[Number(id)]));
    return s;
  } catch {
    return null;
  }
}
function saveSample(x: SavedSample) {
  try {
    sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(x));
  } catch {
    /* private mode: the sample just won't survive a reload */
  }
}

export type VaultView = "vaults" | "portfolio" | "evidence";
type Level = "simple" | "pro";
type Filter = "all" | "open" | "approved" | "low";
type Sort = "apy" | "lock" | "min";
const REPO = "https://github.com/kaizen-builds/lattice/blob/main";

/** Small settings that should survive a reload: detail level, filter, sort. */
function usePref<T extends string>(key: string, initial: T, allowed: readonly T[]): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      const got = localStorage.getItem(key) as T | null;
      return got && allowed.includes(got) ? got : initial;
    } catch {
      return initial;
    }
  });
  return [
    v,
    (n: T) => {
      setV(n);
      try {
        localStorage.setItem(key, n);
      } catch {
        /* private mode */
      }
    },
  ];
}

/** #/vault/hestia opens that vault; the address bar follows what is open. */
function vaultFromHash(): number | null {
  if (typeof window === "undefined") return null;
  const m = /^#\/vault\/(\w+)/.exec(window.location.hash);
  if (!m) return null;
  const v = VAULTS.find((x) => x.name.toLowerCase() === m[1]!.toLowerCase());
  return v ? v.id : null;
}
const VENUS_HASH = `#/vault/${VENUS.name.toLowerCase()}`;
const venusFromHash = () => typeof window !== "undefined" && window.location.hash.toLowerCase() === VENUS_HASH;
/** Aphrodite's row in the sample portfolio. The others use their vault id. */
const VENUS_ROW = -1;
type Position = { principal: bigint; lastDepositAt: number };
type Event = {
  at: number; // sample clock, seconds
  loggedAt?: number; // real time the attempt was made, milliseconds
  mode?: "sample";
  vault: string;
  what: string;
  result: string;
  ok: boolean;
  checks?: Check[];
};

const DAY = 86_400;
/** First two Greek letters of each name: Hestia, Ploutos. */
const MONO: Record<number, string> = { 0: "Εσ", 1: "Πλ" };
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;
const amt = (v: bigint) => `${fromBaseUnits(v)} cUSDC`;
const date = (s: number) => new Date(s * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const stamp = (s: number) =>
  new Date(s * 1000).toLocaleString(undefined, {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short",
  });
const realStamp = (ms?: number) => (ms ? stamp(Math.floor(ms / 1000)) : "Before timestamps were added");
const HIDDEN = "••••••";
/** Activity text with every amount sealed until Reveal. */
const sealAmounts = (s: string) => s.replace(/[\d,]+(?:\.\d+)?\s*(cUSDC|U)\b/g, `${HIDDEN} $1`);
/** Fresh amount for a vault sheet. A typed amount never leaks across vaults. */
const defaultAmount = (id: number | null) => (id === 1 ? "1000" : "500");
/** Room for the deposit panel beside the vault. Below this it is a sheet. */
function useWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1180px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1180px)");
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}
/** One reveal, one surface. Revealing reseals itself after 30 seconds. */
function useReveal(): [boolean, (v: boolean) => void] {
  const [shown, setShown] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const set = (v: boolean) => {
    window.clearTimeout(timer.current);
    setShown(v);
    if (v) timer.current = window.setTimeout(() => setShown(false), 30_000);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [shown, set];
}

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
    <section className={`phead a-${art}`}>
      <div className="wrap">
        <div className="phead-top">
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
              <td>{c.kind === "public" ? "Everyone (it reverts)" : c.kind === "browser" ? "Only you (your browser rule)" : "Only you (encrypted)"}</td>
              {pending && c.kind !== "browser" ? (
                <td>At deposit</td>
              ) : c.reached === false ? (
                <td>
                  Not reached
                  {pro && <small>{c.detail}</small>}
                </td>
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
  const reader = v
    ? readersText(v)
    : "You, the vault auditor if the vault names one (permanent), and anyone you share access with until it ends";
  const rows: [string, string][] = [
    ["Deposit amount, position, yield, payout", reader],
    ["Your private cUSDC balance", "You only. Shared access covers vault positions, not this balance"],
    ["Result of the encrypted entry checks, and whether a deposit counted", "You only"],
    ["Your minimum APY setting", "You only. It stays in your browser and nothing is sent when it refuses"],
    ["Reserve balance and fees collected", "The curator"],
    ["Strategy weights", "The curator and who they share the document with. On chain: only a hash"],
    ["That you deposited or exited, which vault, and when", "Everyone"],
    ["Your unlock time and last deposit time", "Everyone"],
    ["Depositor count (all time), terms, approved list, vault auditor", "Everyone"],
    ["Shield and unshield amounts (getting cUSDC in and out)", "Everyone. Shielding the exact deposit amount can reveal it by inference"],
    ["Access you share, and when it ends", "Everyone sees the addresses and expiry. Only that person can read the position"],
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
      <div className="btnrow">
        <button type="button" className="btn sm" onClick={() => setDoc(v.composition)}>
          Load the demo copy
        </button>
      </div>
      {got && (
        <p className={got === commitment ? "status ok" : "err"}>
          {got === commitment ? "Matches the commitment." : `Does not match. This document hashes to ${short(got)}.`}
        </p>
      )}
      <p className="hint">In this demo the strategy document ships with the app so you can try it. A real curator shares it privately with whoever they choose.</p>
    </div>
  );
}

/** A two-tier vault card: name and APY on top, the key terms in a strip below. */
/** Public, on-chain facts about a deployed vault, each with its source. */
function VaultFacts({ v, depositors }: { v: VaultTerms; depositors: string }) {
  const ev = GATE_EVIDENCE.vaults.find((x) => x.name === v.name);
  if (!ev) return null;
  return (
    <section className="card fcard facts" aria-label="On-chain facts">
      <h3 className="ct">On chain, BNB testnet</h3>
      <dl className="kv">
        <dt>Curator</dt>
        <dd>
          <AddrLink address={GATE_EVIDENCE.curator} />. Sets the terms, funds the reserve, keeps the approved list.
        </dd>
        <dt>Created</dt>
        <dd>
          {GATE_EVIDENCE.date} <TxLink hash={ev.createTx} label="createVault" />
        </dd>
        <dt>APY source</dt>
        <dd>
          Simulated. {pct(v.apyBps)} is a fixed rate in the vault's on-chain terms, set at creation. Not a market rate, and
          nothing is invested.
        </dd>
        <dt>Reserve</dt>
        <dd>
          Encrypted on chain. The curator initially funded {fromBaseUnits(ev.reserveFunded)} cUSDC on {GATE_EVIDENCE.date}{" "}
          <TxLink hash={ev.reserveTx} label="fundReserve" />. That is the amount funded then, not a live balance. Only the
          curator can decrypt the current balance. Yield paid on exits since then reduces it, so do not read the funded
          amount as what is left.
        </dd>
        <dt>Depositors, all time</dt>
        <dd>
          {depositors}. Wallets that have deposited at least once. The on-chain count never goes down after an exit, so it
          doesn't show who is still in. A sample deposit adds you, labelled sample, only while your sample position is open.
          It counts wallets, never amounts.
        </dd>
        <dt>Total deposits</dt>
        <dd>Not published. The gate keeps no public total.</dd>
      </dl>
    </section>
  );
}

/** Simulated value of 1,000 cUSDC held for a year, with the lock end marked. */
function SimChart({ v }: { v: VaultTerms }) {
  const W = 320, H = 120, P = 8, start = 1_000_000_000n;
  const pts = Array.from({ length: 53 }, (_, i) => {
    const held = (i * YEAR) / 52;
    const q = quote(v, start, held);
    return { held, y: Number(q.payout) / 1e6 };
  });
  const ys = pts.map((p) => p.y);
  const lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const x = (held: number) => P + ((W - 2 * P) * held) / YEAR;
  const y = (val: number) => H - P - ((H - 2 * P) * (val - lo)) / span;
  const lockX = x(Math.min(v.lockSeconds, YEAR));
  const end = pts[pts.length - 1]!.y;
  return (
    <figure className="simchart">
      <figcaption>
        <b>Simulated</b> value of 1,000 cUSDC deposited today, if you exit after a given time and the reserve covers the
        yield. After entry and exit fees. A year later: {end.toLocaleString("en-US", { maximumFractionDigits: 2 })} cUSDC.
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Simulated growth over one year at ${pct(v.apyBps)}`}>
        <rect x={P} y={P} width={lockX - P} height={H - 2 * P} className="sim-lock" />
        <polyline points={pts.map((p) => `${x(p.held)},${y(p.y)}`).join(" ")} className="sim-line" />
        <line x1={lockX} x2={lockX} y1={P} y2={H - P} className="sim-mark" />
      </svg>
      <div className="sim-axis">
        <span>Today</span>
        <span>Shaded: locked for {lockLabel(v.lockSeconds)}</span>
        <span>1 year</span>
      </div>
    </figure>
  );
}

function VaultCard({ v, inVault, below, onOpen, onDeposit }: { v: VaultTerms; inVault: boolean; below: boolean; onOpen: () => void; onDeposit: () => void }) {
  return (
    <article className="vc mk">
      <div className="mk-h">
        <Mono id={v.id} />
        <h2>{v.name}</h2>
        <span className="chip pub">{v.gated ? "Approved only" : "Open to all"}</span>
      </div>
      <p className="mk-t">{v.tagline}</p>
      <div className="mk-apy">
        <small>Simulated APY</small>
        <b>{pct(v.apyBps)}</b>
      </div>
      <dl className="mk-f">
        <div><dt>Lock</dt><dd>{lockLabel(v.lockSeconds)}</dd></div>
        <div><dt>Minimum</dt><dd>{fmt(v.minTicket)} cUSDC</dd></div>
        <div><dt>Risk label</dt><dd><RiskTag risk={v.risk} /></dd></div>
        <div><dt>Vault auditor</dt><dd>{v.auditor ? `${v.auditor.label}, permanent` : "None"}</dd></div>
      </dl>
      <div className="mk-c">
        <span className="chip smp">Mock strategy</span>
        {inVault && <span className="chip">You're in</span>}
        {below && <span className="chip warnchip">Below your minimum</span>}
      </div>
      <div className="mk-a">
        <button type="button" className="btn" onClick={onOpen} aria-label={`Open ${v.name}`}>Details</button>
        <button type="button" className="btn primary" onClick={onDeposit} aria-label={`Deposit into ${v.name}`}>Deposit</button>
      </div>
    </article>
  );
}

/** What happened, in words: in, sent back, or refused. */
function ResultCard({
  e,
  unlock,
  checks,
  onClose,
  onPortfolio,
}: {
  e: Event;
  unlock: string | null;
  checks?: Check[];
  onClose: () => void;
  onPortfolio: () => void;
}) {
  const kind = e.ok ? "ok" : e.result.startsWith("Refused") ? "refused" : "partial";
  const title =
    kind === "ok" ? (e.what === "Exit" ? "Exited" : "Deposited") : kind === "partial" ? "Went through. Nothing kept." : "Refused. Nothing sent.";
  return (
    <div className={`result r-${kind}`} role="status" data-testid="result">
      <b>{title}</b>
      <p>{e.result}</p>
      {unlock && <p className="hint">Unlocks {unlock}.</p>}
      {kind === "partial" && (
        <p className="hint">The transaction is public. Why nothing was kept is encrypted, and only you can read it.</p>
      )}
      {checks && (
        <ul className="mini-checks" aria-label="Entry checks">
          {checks.map((c) => (
            <li key={c.name} className={c.reached === false ? undefined : c.pass ? "yes" : "no"}>
              {c.reached === false ? "Not reached" : c.pass ? "Pass" : "Fail"} · {c.name}
              <small>{c.kind === "public" ? "public" : c.kind === "browser" ? "your browser rule" : "only you"}</small>
            </li>
          ))}
        </ul>
      )}
      <div className="btnrow">
        <button type="button" className="btn primary sm" onClick={onPortfolio}>
          See Portfolio
        </button>
        <button type="button" className="btn sm" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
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
  const [level, setLevel] = usePref<Level>("kal.level", "simple", ["simple", "pro"]);
  const [filter, setFilter] = usePref<Filter>("kal.filter", "all", ["all", "open", "approved", "low"]);
  const [sort, setSort] = usePref<Sort>("kal.sort", "apy", ["apy", "lock", "min"]);
  // The sample keeps its own minimum, so trying one there never changes yours.
  const [saved] = useState(loadSample);
  const [liveMin, setLiveMin] = useState(() => readMinApy(typeof localStorage === "undefined" ? undefined : localStorage));
  const [sampleMin, setSampleMin] = useState(() => validMinApy(saved?.minApy ?? 0));
  const minApy = live ? liveMin : sampleMin;
  const setMinApy = (n: number) => {
    if (!live) return setSampleMin(n);
    setLiveMin(n);
    try {
      localStorage.setItem("kal.minApy", String(n));
    } catch {
      /* private mode: keep it for this visit */
    }
  };
  const [openId, setOpenId] = useState<number | null>(vaultFromHash);
  const [venus, setVenus] = useState(venusFromHash);
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [tab, setTab] = useState<"checks" | "strategy" | "privacy" | "terms">("checks");
  const [sheet, setSheetState] = useState<"deposit" | "exit" | null>(null);
  const setSheet = (x: "deposit" | "exit" | null, forId?: number) => {
    setSheetState(x);
    setStep("form");
    setLast(null);
    setRefusalReceipt(null);
    // Never carry a typed amount into another vault, a reopened sheet, or
    // back into the entry-checks preview behind the dialog.
    setAmount(defaultAmount(forId ?? openId));
  };
  const wide = useWide();
  // On wide screens the panel is always open, on Deposit until told otherwise.
  const pane = sheet ?? (wide ? "deposit" : null);
  const [ptab, setPtab] = useState<"active" | "past">("active");
  const [etab, setEtab] = useState<"status" | "acl" | "refusals" | "limits">("status");
  // Sample state. Starts with a private balance, as if already shielded.
  // Kept in sessionStorage so a reload keeps the sample, and mirrored in a ref
  // so two fast clicks each see the other's result.
  const [priv, setPriv] = useState(() => (saved ? BigInt(saved.priv) : SAMPLE_USDC));
  const [sv, setSv] = useState<SampleVenus>(() => unpackVenus(saved?.venus));
  const [positions, setPositions] = useState<Record<number, Position>>(() =>
    saved
      ? Object.fromEntries(Object.entries(saved.positions).map(([k, p]) => [k, { principal: BigInt(p.principal), lastDepositAt: p.lastDepositAt }]))
      : {},
  );
  const [depositors, setDepositors] = useState<Record<number, number>>(() => saved?.depositors ?? { 0: 0, 1: 0, 2: 0 });
  const [eligible, setEligible] = useState<Record<number, boolean>>(() => saved?.eligible ?? {});
  const [paused, setPaused] = useState<Record<number, boolean>>({});
  const [reserveShort, setReserveShort] = useState(false);
  const [clock, setClock] = useState(() => saved?.clock ?? Math.floor(Date.now() / 1000));
  const cur = useRef({ priv, positions, depositors });
  cur.current = { priv, positions, depositors };
  const [log, setLog] = useState<Event[]>(() => saved?.log ?? []);
  useEffect(() => {
    saveSample({
      priv: String(priv),
      positions: Object.fromEntries(
        Object.entries(positions).map(([k, p]) => [k, { principal: String(p.principal), lastDepositAt: p.lastDepositAt }]),
      ),
      depositors,
      eligible,
      clock,
      log,
      minApy: sampleMin,
      venus: packVenus(sv),
    });
  }, [priv, positions, depositors, eligible, clock, log, sampleMin, sv]);
  // Each reveal is scoped to its surface and reseals after 30 seconds:
  // portfolio amounts, the deposit balance, the exit figures, the detail stat.
  const [summaryShown, setSummaryShown] = useReveal();
  const [activityShown, setActivityShown] = useReveal();
  const [pastShown, setPastShown] = useReveal();
  const [rowShownIds, setRowShownIds] = useState<ReadonlySet<number>>(new Set());
  const rowTimer = useRef<number | undefined>(undefined);
  const toggleRowShown = (id: number) => {
    window.clearTimeout(rowTimer.current);
    // One row at a time, so the countdown beside it is the real one.
    if (rowShownIds.has(id)) {
      setRowShownIds(new Set());
      if (!live) mark("reveal");
      return;
    }
    setRowShownIds(new Set([id]));
    rowTimer.current = window.setTimeout(() => {
      setRowShownIds(new Set());
      if (!live) mark("reveal");
    }, 30_000);
  };
  useEffect(() => () => window.clearTimeout(rowTimer.current), []);
  const [balanceShown, setBalanceShown] = useReveal();
  const [exitShown, setExitShown] = useReveal();
  const [detailShown, setDetailShown] = useReveal();
  const [amount, setAmount] = useState(() => defaultAmount(vaultFromHash()));
  const [last, setLast] = useState<Event | null>(null);
  const [refusalReceipt, setRefusalReceipt] = useState<{
    vault: string; what: string; result: string; at: number; logged: boolean; checks?: Check[];
  } | null>(null);
  const parsed = parseUsdcAmount(amount);
  const pro = level === "pro";
  const firstMinApy = useRef(true);
  useEffect(() => {
    if (firstMinApy.current) { firstMinApy.current = false; return; }
    setLast(null);
    setRefusalReceipt(null);
  }, [minApy]);
  const gateVaults = useGateVaults();
  // Manual hash edits and Back/Forward re-render without a reload.
  useEffect(() => {
    const onHash = () => {
      const id = vaultFromHash();
      setOpenId(id);
      setVenus(venusFromHash());
      setAmount(defaultAmount(id));
      setLast(null);
      setRefusalReceipt(null);
      setSheetState(null);
      setStep("form");
      setBalanceShown(false);
      setExitShown(false);
      setDetailShown(false);
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, []);
  // Tab clicks push #/vaults, #/portfolio or #/evidence without a hashchange
  // event. Keep what renders in step with the address bar either way.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const h = window.location.hash;
    setVenus(venusFromHash());
    if (h === "#/vaults" || venusFromHash()) setOpenId(null);
    else {
      const id = vaultFromHash();
      if (id !== null && view === "vaults") setOpenId(id);
    }
  }, [view]);
  // Keep the address bar in step with the page, so any view can be shared.
  // A valid route typed by hand is left alone for the listener above; only
  // an unknown hash is canonicalised.
  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash.startsWith("#/claim")) return;
    const h = window.location.hash;
    const valid = h === "#/vaults" || h === "#/portfolio" || h === "#/evidence" || vaultFromHash() !== null || venusFromHash();
    if (valid) return;
    const v = view === "vaults" && openId !== null ? `#/vault/${VAULTS[openId]!.name.toLowerCase()}` : `#/${view}`;
    history.replaceState(null, "", v);
  }, [view, openId]);
  /** One depositor count everywhere: the gate's, read now. Sample deposits are added and labelled. */
  const depositorsText = (id: number) => {
    const chain = gateVaults[id];
    if (!chain) return "…";
    // One label everywhere: all time. Sample addition only while you hold a
    // sample position; after a sample exit the label and the +1 go together.
    if (live || !positions[id]) return String(chain.depositors);
    return `${chain.depositors + 1} (incl. you, sample)`;
  };
  const isPaused = (id: number) => (live ? !!gateVaults[id]?.paused : !!paused[id]);

  const add = (e: Event) => {
    const stamped = { ...e, mode: "sample" as const, loggedAt: e.loggedAt ?? Date.now() };
    setLog((l) => [stamped, ...l].slice(0, 30));
    setLast(stamped);
    if (e.ok && e.what === "Deposit") mark("deposit");
    if (e.ok && e.what === "Exit") mark("exit");
    if (!e.ok && e.result.startsWith("Refused")) mark("refusal");
  };
  const openVenus = () => {
    setOpenId(null);
    setVenus(true);
    try { history.pushState(null, "", VENUS_HASH); } catch { /* file preview */ }
    window.scrollTo({ top: 0 });
  };
  const open = (id: number) => {
    setVenus(false);
    setOpenId(id);
    setLast(null);
    setRefusalReceipt(null);
    setBalanceShown(false);
    setExitShown(false);
    setDetailShown(false);
    setTab("checks");
    setAmount(defaultAmount(id));
    setSheetState(null);
    setStep("form");
    go("vaults");
    try { history.pushState(null, "", `#/vault/${VAULTS[id]!.name.toLowerCase()}`); } catch { /* file preview */ }
    window.scrollTo({ top: 0 });
  };
  const state = (v: VaultTerms) => ({
    paused: !!paused[v.id],
    eligible: !!eligible[v.id],
    balance: priv,
    position: positions[v.id]?.principal ?? 0n,
  });

  // A refusal is logged only when the user actually tries: a Try button on a
  // preblocked sheet, Review on a blocked amount, or Confirm. Opening a
  // sheet, typing, or changing a setting logs nothing.
  const logRefusal = (v: VaultTerms, what: string, result: string, checks?: Check[]) => {
    const at = Date.now();
    if (live) {
      // A disconnected or live browser-rule refusal is not sample activity.
      // Show the receipt here; do not write it into the sample log.
      setRefusalReceipt({ vault: v.name, what, result, at, logged: false, checks });
      return;
    }
    add({ at: clock, loggedAt: at, vault: v.name, what, result, ok: false, checks });
    setRefusalReceipt({ vault: v.name, what, result, at, logged: true, checks });
  };
  const loggedNote = (v: VaultTerms) =>
    refusalReceipt && refusalReceipt.vault === v.name ? (
      <div className="result r-refused" role="status" data-testid="refusal-receipt">
        <b>{refusalReceipt.what} refused</b>
        <p>{refusalReceipt.result}</p>
        {refusalReceipt.checks && (
          <ul className="bul">
            {refusalReceipt.checks.map((c) => (
              <li key={c.name}>{c.reached === false ? "Not reached" : c.pass ? "Pass" : "Fail"} · {c.name}</li>
            ))}
          </ul>
        )}
        <p className="hint">
          {refusalReceipt.logged
            ? `Logged in Sample Activity at ${realStamp(refusalReceipt.at)}. Nothing was sent.`
            : `Shown here only at ${realStamp(refusalReceipt.at)}. It was not added to Sample Activity, and nothing was sent.`}
        </p>
      </div>
    ) : null;

  function deposit(v: VaultTerms) {
    if (!parsed.ok) return;
    const { priv, positions, depositors } = cur.current;
    const pos = positions[v.id];
    const r = runDeposit(
      v,
      { paused: !!paused[v.id], eligible: !!eligible[v.id], balance: priv, position: pos?.principal ?? 0n },
      parsed.value,
    );
    if (r.reverted) {
      return add({ at: clock, vault: v.name, what: "Deposit", result: `Refused: ${r.reverted.error}. ${r.reverted.plain}`, ok: false, checks: [minApyCheck(v, minApy), ...r.checks] });
    }
    // The transaction went through: the depositor count moves and the lock restarts, pass or fail.
    const next = {
      priv: priv - r.kept,
      positions: { ...positions, [v.id]: { principal: (pos?.principal ?? 0n) + r.added, lastDepositAt: clock } },
      depositors: pos ? depositors : { ...depositors, [v.id]: (depositors[v.id] ?? 0) + 1 },
    };
    cur.current = next;
    setPriv(next.priv);
    setPositions(next.positions);
    setDepositors(next.depositors);
    const failed = r.checks.filter((c) => !c.pass && c.reached !== false);
    add({
      at: clock,
      vault: v.name,
      what: "Deposit",
      ok: failed.length === 0,
      checks: [minApyCheck(v, minApy), ...r.checks],
      result:
        failed.length === 0
          ? `In. ${amt(r.added)} added to your position, entry fee ${amt(r.entryFee)}.`
          : `Went through, but 0 kept. Failed: ${failed.map((c) => c.name.toLowerCase()).join("; ")}. Your balance is unchanged.`,
    });
  }

  function exit(v: VaultTerms) {
    const { priv, positions, depositors } = cur.current;
    const p = positions[v.id];
    if (!p) return add({ at: clock, vault: v.name, what: "Exit", result: "Refused: NoPosition. You are not in this vault.", ok: false });
    const lock = exitCheck(p.lastDepositAt, v.lockSeconds, clock);
    if (lock) return add({ at: clock, vault: v.name, what: "Exit", result: `Refused: ${lock.error}. ${lock.plain}`, ok: false });
    const q = exitBreakdown(v, p.principal, clock - p.lastDepositAt, !reserveShort);
    const next = { ...positions };
    delete next[v.id];
    const nextDepositors = { ...depositors, [v.id]: Math.max(0, (depositors[v.id] ?? 1) - 1) };
    cur.current = { ...cur.current, priv: priv + q.payout, positions: next, depositors: nextDepositors };
    setPriv(priv + q.payout);
    setPositions(next);
    setDepositors(nextDepositors);
    add({
      at: clock,
      vault: v.name,
      what: "Exit",
      ok: true,
      result: `Out. ${amt(q.payout)} back to your private balance. Breakdown: principal ${amt(q.principal)} + yield paid ${amt(q.yieldPaid)} - exit fee ${amt(q.exitFee)} = ${amt(q.payout)}. Yield due ${amt(q.yieldDue)}; yield forfeited ${amt(q.yieldForfeited)}${q.reserveCovers ? "." : " because the reserve was short."}`,
    });
  }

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
          title="Your positions"
          sub="Live on BNB Chain testnet. Amounts are encrypted and stay hidden on screen until you reveal them. Readers: you, a vault's named auditor, and anyone you share access with."
        />
        <VenusHolding onOpen={() => { go("vaults"); openVenus(); }} />
        <LivePortfolio go={go} open={open} openExit={(id) => { open(id); setSheet("exit", id); }} goSample={goSample} />
      </>
    );
  }
  if (view === "portfolio") {
    const vWorth = venusWorth(sv, clock);
    const inVenus = vWorth > 0n || !!sv.batch;
    const plusU = (x: bigint) => (summaryShown && x > 0n ? ` + ${fromBaseUnits(x)} U` : "");
    const rows = live ? [] : Object.entries(positions).map(([id, p]) => ({ v: VAULTS[Number(id)], p }));
    const total = rows.reduce((s, r) => s + r.p.principal, 0n);
    const worth = rows.reduce((s, r) => s + exitQuote(r.v, r.p.principal, clock - r.p.lastDepositAt, !reserveShort).payout, 0n);
    const show = (x: bigint) => (live ? "-" : summaryShown ? amt(x) : HIDDEN);
    const past = log.filter((e) => e.what === "Exit" && e.ok);
    return (
      <>
        <Hero
          art="profile"
          title="Your positions"
          sub="Sample account. Amounts stay hidden on screen until you reveal them. Readers: you, a vault's named auditor, and anyone you share access with."
          right={
            !live && (
              <button type="button" className="hbtn" onClick={() => setSummaryShown(!summaryShown)}>
                <I n="eye" />
                {summaryShown ? "Hide summary" : "Reveal summary"}
              </button>
            )
          }
        >
          <div className="psum">
            <div className="psum-h">Portfolio summary</div>
            <div>
              <span>Positions</span>
              <b>{rows.length + (inVenus ? 1 : 0)}</b>
            </div>
            <div>
              <span>Position value</span>
              <b>{show(total)}{plusU(vWorth)}</b>
            </div>
            <div>
              <span>Private balance</span>
              <b>{show(priv)}{plusU(sv.u)}</b>
            </div>
            <div>
              <span>Worth if you exit now</span>
              <b className="g">{show(worth)}{plusU(vWorth)}</b>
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
            rows.length === 0 && !inVenus ? (
              <section className="card empty" aria-label="Your vaults">
                <h3>No active positions</h3>
                <p>Pick a vault to see your position here.</p>
                <button type="button" className="btn primary sm" onClick={() => go("vaults")}>
                  Browse vaults
                </button>
              </section>
            ) : (
              <section className="vlist" aria-label="Your vaults">
                {inVenus && (
                  <section className="vc static vhold" aria-label={VENUS.name}>
                    <span className="mono-g" aria-hidden="true">Αφ</span>
                    <span className="n">
                      <b>{VENUS.name}</b>
                      <small>{sv.batch ? "A batch is waiting for you" : "Earning at the sample rate"}</small>
                    </span>
                    <b data-testid="v-hold">{rowShownIds.has(VENUS_ROW) ? `${fromBaseUnits(vWorth)} U` : HIDDEN}</b>
                    <span className="btnrow">
                      <button type="button" className="btn sm" onClick={() => toggleRowShown(VENUS_ROW)}>{rowShownIds.has(VENUS_ROW) ? "Hide" : "Reveal"}</button>
                      <button type="button" className="btn sm" onClick={() => { go("vaults"); openVenus(); }}>Open</button>
                    </span>
                    {rowShownIds.has(VENUS_ROW) && <SealsIn />}
                  </section>
                )}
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
                          <small>Worth now</small>
                          <b data-testid="worth">{rowShownIds.has(v.id) ? amt(q.payout) : HIDDEN}</b>
                        </span>
                      </span>
                      <span className="vc-strip">
                        <span>
                          <span className="kvp">Position (net of entry fee) · <b data-testid="position">{rowShownIds.has(v.id) ? amt(p.principal) : HIDDEN}</b></span>
                          <i />
                          <span className="kvp">Unlocks · <b>{lock ? unlockLabel(p.lastDepositAt + v.lockSeconds, clock) : "Now"}</b></span>
                          <i />
                          <span className="kvp">Vault auditor · <b>{v.auditor ? `${v.auditor.label}, permanent` : "None"}</b></span>
                        </span>
                        <span>
                          <button type="button" className="btn sm" onClick={() => toggleRowShown(v.id)}>
                            {rowShownIds.has(v.id) ? "Hide" : "Reveal"}
                          </button>{" "}
                          <button type="button" className="btn sm" onClick={() => { open(v.id); setSheet("exit", v.id); }}>
                            Exit
                          </button>
                          {rowShownIds.has(v.id) && <SealsIn />}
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
              <p className="hint">
                Past amounts stay sealed until you reveal them here.{" "}
                <button type="button" className="linkish" onClick={() => setPastShown(!pastShown)}>
                  {pastShown ? "Hide past amounts" : "Reveal past amounts"}
                </button>
              </p>
              {past.map((e, i) => (
                <div key={i} className="card pastrow">
                  <b>{e.vault}</b> <span>Sample time {stamp(e.at)} · logged {realStamp(e.loggedAt)}</span>
                  <p className="yes">{pastShown ? e.result : sealAmounts(e.result)}</p>
                </div>
              ))}
            </section>
          )}
          {!live && (
            <section className="card fcard" aria-label="Activity">
              <h3 className="ct">Sample activity and refusals</h3>
              <p className="hint">
                Sample only. Live and disconnected attempts are not written here. Amounts stay sealed until you reveal them here.{" "}
                <button type="button" className="linkish" onClick={() => setActivityShown(!activityShown)}>
                  {activityShown ? "Hide activity amounts" : "Reveal activity amounts"}
                </button>
              </p>
              {log.length === 0 ? (
                <p className="hint">Nothing yet in this sample. Every deposit, exit and refusal shows here and stays after a reload in this tab.</p>
              ) : (
                <div className="scroll">
                  <table className="ptable stackm">
                    <thead>
                      <tr>
                        <th>Sample time</th>
                        <th>Logged</th>
                        <th>Vault</th>
                        <th>Tried</th>
                        <th>Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {log.map((e, i) => (
                        <tr key={log.length - i}>
                          <td data-l="Sample time">{stamp(e.at)}</td>
                          <td data-l="Logged">{realStamp(e.loggedAt)}</td>
                          <td data-l="Vault">{e.vault}</td>
                          <td data-l="Tried">{e.what}</td>
                          <td data-l="Result" className={e.ok ? "yes" : "no"}>{activityShown ? e.result : sealAmounts(e.result)}</td>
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
      ["Deposit below your minimum APY", "Refused in your browser, nothing sent", false, "Only you. No transaction exists"],
      ["Deposit into a paused vault", "Reverts: VaultPaused", false, "Everyone sees the refused transaction, your address, the vault and the time. No amount"],
      ["Deposit without approval", "Reverts: NotEligible", false, "Everyone sees the refused transaction, your address, the vault and the time. No amount"],
      ["Deposit more than you hold", "Goes through, moves 0", false, "Everyone sees a deposit happened. Only you learn it moved 0"],
      ["Deposit under the minimum", "Goes through, all sent back", false, "Everyone sees a deposit happened. Only you learn it came back"],
      ["Deposit over the 1,000,000 cap", "Goes through, moves 0", false, "Everyone sees a deposit happened. Only you learn it moved 0"],
      ["Exit before the lock ends", "Reverts: Locked(until)", false, "Everyone, including your unlock time. No amount"],
      ["Exit with no position", "Reverts: NoPosition", false, "Everyone. No amount"],
      ["Stranger or curator decrypts your position", "Refused by the ACL", false, "Nobody learns the amount. Tested"],
      ["Stranger decrypts your entry-check result", "Refused by the ACL", false, "Nobody learns the result. Tested"],
      ["Vault auditor reads your position", "Read succeeds, funds cannot move", true, "The named auditor learns the amount. No on-chain record of the read"],
      ["Someone you shared access with reads it", "Read succeeds until expiry or revoke", true, "That person learns the amount. Everyone sees the grant and expiry addresses"],
      ["Curator pauses, then you exit", "Exit works", true, "Everyone sees the exit and time. The payout amount stays with its readers. Tested"],
      ["Reserve is short at exit", "Principal back, 0 yield, minus exit fee", true, "Everyone sees the exit. Only its readers learn the payout and that yield was 0"],
    ];
    return (
      <>
        <Hero
          art="nike"
          title="What is real, and what is not"
          sub="Live, mocked or planned. Who can read what. Every refusal, and who learns about it."
          chips={["Live on BNB testnet", "11 vault contract tests", "Mock strategies", "Unaudited"]}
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
                      <td>Vault contract</td>
                      <td>
                        LIVE on BNB testnet: <AddrLink address={GATE_ADDRESS} /> ·{" "}
                        <TxLink hash={GATE_EVIDENCE.deployTx} label="deploy tx" /> · 11 tests pass on the fhevm mock
                      </td>
                    </tr>
                    <tr>
                      <td>Vaults Hestia, Ploutos, Hermes and Dokime</td>
                      <td>
                        LIVE: created and reserves funded on chain. Dokime is a proof vault with a 2-minute lock, so an
                        exit after the lock could be shown in minutes. Hermes is retired: nobody ever deposited in it. Neither is in the app.{" "}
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
                        Refusals, and the record{" "}
                        <a href={`${REPO}/contracts/deployments/yield-gate.json`} target="_blank" rel="noreferrer">yield-gate.json</a>.
                        Re-check it yourself with no keys:{" "}
                        <a href={`${REPO}/evidence/verify-gate.mjs`} target="_blank" rel="noreferrer">node evidence/verify-gate.mjs</a>.
                      </td>
                    </tr>
                    <tr>
                      <td>Shared access (expires, revocable)</td>
                      <td>
                        LIVE through Zama's ACL, gate unchanged. A holder granted an auditor access, the auditor read 500
                        cUSDC, the holder revoked, the next read was refused:{" "}
                        <TxLink hash={DELEGATION.grantTx} label="grant" /> · <TxLink hash={DELEGATION.revokeTx} label="revoke" /> ·{" "}
                        <a href={`${REPO}/contracts/deployments/delegation-testnet.json`} target="_blank" rel="noreferrer">record</a>
                      </td>
                    </tr>
                    <tr>
                      <td>Planned route: Venus</td>
                      <td>
                        Not connected to these vaults. Checked on testnet {VENUS_TESTNET.date} with plain USDT, amount public. {VENUS.name} is connected.{" "}
                        <TxLink hash={VENUS_TESTNET.supplyTx} label="supply" /> · <TxLink hash={VENUS_TESTNET.redeemTx} label="redeem" />
                      </td>
                    </tr>
                    <tr>
                      <td>This app in Sample mode</td>
                      <td>MOCK: the contract's checks and maths, run in your browser</td>
                    </tr>
                    <tr>
                      <td>Hestia, Ploutos</td>
                      <td>MOCK strategies: nothing is invested, the APY is simulated</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
            {etab === "acl" && <AclTable />}
            {etab === "refusals" && (
              <>
                <div className="scroll">
                  <table className="ptable stackm">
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
                          <td data-l="Try">{t}</td>
                          <td data-l="Result" className={ok ? "yes" : "no"}>{r}</td>
                          <td data-l="Who learns it">{w}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="hint" style={{ marginTop: 12 }}>
                  The checks on the amount can't revert: a revert would tell everyone the amount was too small or too big.
                </p>
                <h3 className="sub-h">Exit payout breakdown</h3>
                <p className="hint">
                  Payout = principal (net of entry fee) + yield paid - exit fee. Yield due is position x simulated APY x days
                  since the last deposit / 365, capped at one year. If the encrypted reserve cannot cover all yield due, yield
                  paid is 0 and the full yield due is forfeited. The exit sheet and Sample Activity show principal, yield due,
                  yield paid, yield forfeited, reserve status, exit fee and payout before and after exit.
                </p>
                <h3 className="sub-h">Proved on chain, 21 Dec 2026</h3>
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
                  <li>
                    A vault auditor's access is permanent for that vault. You see who it is, with its address, before you deposit.
                    Access you share yourself is different: it expires, and you can revoke it.
                  </li>
                  <li>Position cap: {fromBaseUnits(MAX_POSITION)} cUSDC. Testnet only, unaudited.</li>
                </ul>
                <p className="hint">
                  Source and tests: <a href={`${REPO}/contracts/contracts/LatticeYieldGate.sol`} target="_blank" rel="noreferrer">vault contract</a>
                  {" · "}
                  <a href={`${REPO}/contracts/test/LatticeYieldGate.ts`} target="_blank" rel="noreferrer">its tests</a>
                  {" · "}
                  <a href={`${REPO}/docs/YIELD_GATE.md`} target="_blank" rel="noreferrer">docs/YIELD_GATE.md</a>
                  {" · "}
                  <a href={`${REPO}/docs/CONFIDENTIALITY.md`} target="_blank" rel="noreferrer">inference risks</a>
                </p>
              </>
            )}
          </section>
        </div>
      </>
    );
  }

  // ===================================================================== venus
  if (venus)
    return (
      <VenusPage
        minApy={minApy}
        removeMin={() => setMinApy(0)}
        sample={live ? undefined : {
          state: sv, set: setSv, clock, setClock,
          log: (what, result, ok) => add({ at: clock, vault: VENUS.name, what, result, ok }),
        }}
        back={() => {
          setVenus(false);
          try { history.pushState(null, "", "#/vaults"); } catch { /* file preview */ }
          window.scrollTo({ top: 0 });
        }}
      />
    );

  // ==================================================================== detail
  const v = openId === null ? null : VAULTS[openId];
  if (v) {
    const p = live ? undefined : positions[v.id];
    const lastChecks = last && last.vault === v.name ? last.checks : undefined;
    const preview = [minApyCheck(v, minApy), ...(parsed.ok ? runDeposit(v, state(v), parsed.value).checks : [])];
    const allChecks = [minApyCheck(v, minApy), ...runDeposit(v, { paused: false, eligible: true, balance: MAX_POSITION, position: 0n }, v.minTicket).checks];
    const q = parsed.ok ? quote(v, parsed.value, 0) : null;
    const lock = p ? exitCheck(p.lastDepositAt, v.lockSeconds, clock) : null;
    const xq = p ? exitBreakdown(v, p.principal, clock - p.lastDepositAt, !reserveShort) : null;
    const ev = GATE_EVIDENCE.vaults.find((x) => x.name === v.name);
    const guard = !live && parsed.ok ? depositGuard(v, parsed.value, { balance: priv, position: p?.principal ?? 0n }) : null;
    const resWarn = parsed.ok && ev ? reserveWarning(v, parsed.value, ev.reserveFunded) : null;
    const stats: [string, ReactNode][] = [
      ["Simulated APY", pct(v.apyBps)],
      ["Lock", lockLabel(v.lockSeconds)],
      ["Minimum", <>{fmt(v.minTicket)} <em>cUSDC</em></>],
    ];
    const facts: [string, ReactNode][] = [
      ["Risk label", <RiskTag risk={v.risk} />],
      ["Who can deposit", v.gated ? "Approved wallets only" : "Open to all"],
      ["Vault auditor", v.auditor ? `${v.auditor.label}, permanent` : "None"],
      ["Entry fee", v.entryFeeBps ? pct(v.entryFeeBps) : "None"],
      ["Exit fee", v.exitFeeBps ? pct(v.exitFeeBps) : "None"],
      ["Your position (net of entry fee)", live ? "Encrypted. Reveal it in Portfolio" : p ? (detailShown ? amt(p.principal) : HIDDEN) : "None"],
    ];
    // The same form fills the side panel (wide) and the sheet (phones).
    const paneBody = (
      <>
            {pane === "deposit" && belowMinApy(v, minApy) ? (
              <div className="egate" data-testid="minapy-refusal">
                <p>
                  <b>Refused by your minimum APY.</b> You asked for at least {pct(minApy)}. {v.name}'s simulated APY is{" "}
                  {pct(v.apyBps)}, read from its terms on chain. Nothing was sent.
                </p>
                <p className="hint">This check runs in your browser before your wallet is asked for anything. It is your rule, not the vault's.</p>
                <div className="btnrow">
                  <button
                    type="button"
                    className="btn sm"
                    disabled={refusalReceipt?.vault === v.name}
                    onClick={() =>
                      logRefusal(v, "Deposit", `Refused by your minimum APY. You asked for at least ${pct(minApy)}; ${v.name} simulates ${pct(v.apyBps)}. Nothing was sent.`, preview)
                    }
                  >
                    {refusalReceipt?.vault === v.name ? "Refusal receipt below" : "Try deposit anyway"}
                  </button>
                  <button type="button" className="btn sm" onClick={() => setMinApy(0)}>
                    Remove my minimum
                  </button>
                </div>
                {loggedNote(v)}
              </div>
            ) : live ? (
              pane === "deposit" ? (
                <LiveDepositSheet key={`dep-${v.id}`} v={v} goSample={goSample} paused={isPaused(v.id)} reserveFunded={ev?.reserveFunded} onDone={() => setSheet(null)} />
              ) : (
                <LiveExitSheet key={`exit-${v.id}`} v={v} goSample={goSample} />
              )
            ) : step === "done" && last && last.vault === v.name ? (
              <ResultCard
                e={last}
                unlock={pane === "deposit" && last.ok ? unlockLabel(clock + v.lockSeconds, clock) : null}
                onClose={() => setSheet(null)}
                onPortfolio={() => {
                  setSheet(null);
                  go("portfolio");
                }}
                checks={last.checks}
              />
            ) : pane === "deposit" ? (
              isPaused(v.id) ? (
                <div className="egate" data-testid="preblock">
                  <p>
                    <b>Deposits are paused.</b> The curator has paused new deposits into {v.name}. Exits stay open.
                  </p>
                  <p className="hint">The contract would refuse this with VaultPaused, so nothing is offered to send.</p>
                  <button
                    type="button"
                    className="btn sm"
                    disabled={refusalReceipt?.vault === v.name}
                    onClick={() => logRefusal(v, "Deposit", "Refused: VaultPaused. Deposits are paused. Exits stay open. Nothing was sent.", preview)}
                  >
                    {refusalReceipt?.vault === v.name ? "Refusal receipt below" : "Try deposit anyway"}
                  </button>
                  {loggedNote(v)}
                </div>
              ) : v.gated && !eligible[v.id] ? (
                <div className="egate" data-testid="preblock">
                  <p>
                    <b>Approved wallets only.</b> Yours is not on {v.name}'s list, so the contract would refuse a deposit with
                    NotEligible. Nothing is offered to send.
                  </p>
                  <div className="btnrow">
                    <button
                      type="button"
                      className="btn sm"
                      disabled={refusalReceipt?.vault === v.name}
                      onClick={() => logRefusal(v, "Deposit", "Refused: NotEligible. Approved wallets only. Nothing was sent.", preview)}
                    >
                      {refusalReceipt?.vault === v.name ? "Refusal receipt below" : "Try deposit anyway"}
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => {
                        setEligible({ ...eligible, [v.id]: true });
                        setLast(null);
                        add({ at: clock, vault: v.name, what: "Access", result: "The curator approved this wallet in the sample. No request was sent on chain.", ok: true });
                      }}
                    >
                      Ask the curator to approve this wallet
                    </button>
                  </div>
                  <p className="hint">
                    Sample only: approval is instant here. Live, the curator has to add your wallet themselves. This app sends
                    no request for you.
                  </p>
                  {loggedNote(v)}
                </div>
              ) : step === "form" ? (
                <>
                  <AmountField id="yv-amt" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
                    <p className="hint">
                      Private balance: {balanceShown ? amt(priv) : "hidden"}.{" "}
                      <button type="button" className="linkish" onClick={() => setBalanceShown(!balanceShown)}>
                        {balanceShown ? "Hide balance" : "Reveal balance"}
                      </button>{" "}
                      Reveal it to check this amount is covered. The deposit amount is encrypted in your browser.
                    </p>
                    {!parsed.ok && <p className="err">{parsed.error}</p>}
                    {guard?.block && (
                      <p className="err" data-testid="amount-block">
                        {guard.block}
                      </p>
                    )}
                    {guard?.warn && <p className="st warn">{guard.warn}</p>}
                  </AmountField>
                  {resWarn && (
                    <p className="st warn" data-testid="reserve-warn">
                      {resWarn}
                    </p>
                  )}
                  {reserveShort && (
                    <p className="st warn" data-testid="reserve-short-warn">
                      Sample reserve is short: at exit you would get your position back with 0 yield, minus the exit fee.
                    </p>
                  )}
                  <TermsLine v={v} />
                  <button
                    className="btn primary"
                    disabled={!parsed.ok || !!guard?.block}
                    onClick={() => setStep("review")}
                  >
                    Review deposit
                  </button>
                  {(!parsed.ok || guard?.block) && (
                    <p className="hint">Fix the amount above to continue. This is validation, not a refusal, so nothing is logged.</p>
                  )}
                </>
              ) : (
                <>
                  <p className="rv-h">Check before you send</p>
                  <div className="pv" data-testid="review">
                    <Row k="Amount">{parsed.ok ? amt(parsed.value) : "-"}</Row>
                    <Row k="Entry fee">{q ? amt(q.entryFee) : "-"}</Row>
                    <Row k="Exit fee, taken when you leave">{pct(v.exitFeeBps)}</Row>
                    <Row k="Added to your position (net of entry fee)">{q ? amt(q.position) : "-"}</Row>
                    <Row k="Unlocks">{unlockLabel(clock + v.lockSeconds, clock)}</Row>
                    {p && <Row k="Your lock">Restarts from this deposit</Row>}
                    <Row k="Simulated APY">{pct(v.apyBps)}. Nothing is invested</Row>
                    <Row k="Can read it">{readersText(v)}</Row>
                    <Row k="Vault auditor">
                      {v.auditor ? <AuditorName v={v} full /> : "None. Nobody is named."}
                    </Row>
                  </div>
                  {reserveShort && (
                    <p className="st warn" data-testid="reserve-short-warn">
                      Sample reserve is short: at exit you would get your position back with 0 yield, minus the exit fee.
                    </p>
                  )}
                  {guard?.warn && <p className="st warn">{guard.warn}</p>}
                  {resWarn && <p className="st warn">{resWarn}</p>}
                  <More label="All terms of this vault">
                    <MaterialTerms v={v} />
                  </More>
                  <div className="btnrow">
                    <button
                      className="btn primary"
                      onClick={() => {
                        deposit(v);
                        setStep("done");
                      }}
                    >
                      Confirm deposit
                    </button>
                    <button type="button" className="btn" onClick={() => setStep("form")}>
                      Back
                    </button>
                  </div>
                </>
              )
            ) : !p ? (
              <div className="egate" data-testid="preblock">
                <p>
                  <b>No position.</b> You are not in {v.name}, so there is nothing to exit.
                </p>
                <button
                  type="button"
                  className="btn sm"
                  disabled={refusalReceipt?.vault === v.name}
                  onClick={() => logRefusal(v, "Exit", "Refused: NoPosition. You are not in this vault. Nothing was sent.")}
                >
                  {refusalReceipt?.vault === v.name ? "Refusal receipt below" : "Try exit anyway"}
                </button>
                {loggedNote(v)}
              </div>
            ) : lock ? (
              <>
                <div className="pv">
                  <Row k="Position (net of entry fee)">{exitShown ? amt(p.principal) : HIDDEN}</Row>
                  <Row k="Unlocks">{unlockLabel(p.lastDepositAt + v.lockSeconds, clock)}</Row>
                </div>
                <div className="egate" data-testid="preblock">
                  <p>
                    <b>Still locked.</b> Exit opens {unlockLabel(p.lastDepositAt + v.lockSeconds, clock)}. The contract would
                    refuse it before then with Locked, so nothing is offered to send.
                  </p>
                  <p className="hint">Sample: move the clock forward to see the exit.</p>
                  <button
                    type="button"
                    className="btn sm"
                    disabled={refusalReceipt?.vault === v.name}
                    onClick={() =>
                      logRefusal(v, "Exit", `Refused: Locked. Exit opens ${unlockLabel(p.lastDepositAt + v.lockSeconds, clock)}. Nothing was sent.`)
                    }
                  >
                    {refusalReceipt?.vault === v.name ? "Refusal receipt below" : "Try exit anyway"}
                  </button>
                  {loggedNote(v)}
                  {clockBar}
                </div>
              </>
            ) : (
              <>
                <div className="pv" data-testid={step === "review" ? "review" : undefined}>
                  <Row k="Principal (net of entry fee)">{exitShown ? amt(p.principal) : HIDDEN}</Row>
                  <Row k="Simulated yield due">{xq ? (exitShown ? amt(xq.yieldDue) : HIDDEN) : "-"}</Row>
                  <Row k="Yield paid">{xq ? (exitShown ? amt(xq.yieldPaid) : HIDDEN) : "-"}</Row>
                  <Row k="Yield forfeited">{xq ? (exitShown ? amt(xq.yieldForfeited) : HIDDEN) : "-"}</Row>
                  <Row k="Reserve">{reserveShort ? "Short in this sample: yield is not paid" : "Covers yield in this sample"}</Row>
                  <Row k="Exit fee">{xq ? (exitShown ? amt(xq.exitFee) : HIDDEN) : pct(v.exitFeeBps)}</Row>
                  <Row k="Payout = principal + yield paid - exit fee">{xq ? (exitShown ? amt(xq.payout) : HIDDEN) : "-"}</Row>
                  <Row k="Unlocked">Since {whenTz(p.lastDepositAt + v.lockSeconds)}</Row>
                </div>
                {reserveShort && <p className="st warn">The reserve is short: you get your position back with 0 yield, minus the exit fee.</p>}
                {!exitShown && (
                  <button type="button" className="txt" onClick={() => setExitShown(true)}>
                    <I n="eye" />
                    Reveal
                  </button>
                )}
                {exitShown && <SealsIn />}
                {step === "form" ? (
                  <button className="btn primary" onClick={() => setStep("review")}>
                    Review exit
                  </button>
                ) : (
                  <>
                    <p className="hint">Your whole position leaves {v.name} and goes back to your private balance.</p>
                    <div className="btnrow">
                      <button
                        className="btn primary"
                        onClick={() => {
                          exit(v);
                          setStep("done");
                        }}
                      >
                        Confirm exit
                      </button>
                      <button type="button" className="btn" onClick={() => setStep("form")}>
                        Back
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
      </>
    );
    return (
      <>
        <div className="wrap dcols">
        <div className="dmain">
        <section className="dbar">
          <div>
            <div className="dbar-top">
              <button type="button" className="back" aria-label="All vaults" onClick={() => { setOpenId(null); setAmount(defaultAmount(null)); setLast(null); setDetailShown(false); setBalanceShown(false); setExitShown(false); try { history.pushState(null, "", "#/vaults"); } catch { /* file preview */ } }}>
                ←
              </button>
              <span className="vpill">
                <Mono id={v.id} />
                <b>{v.name}</b>
              </span>
              <LevelSwitch level={level} setLevel={setLevel} />
            </div>
            <p className="dtag">{v.tagline}</p>
            <p className="dnote">
              Mock strategy on BNB testnet. Nothing is invested, and the APY is simulated.
              {live && " Deposits and exits are real testnet transactions."}
            </p>
            <div className="dbig">
              {stats.map(([k, val]) => (
                <div key={k}>
                  <span>{k}</span>
                  <b>{val}</b>
                </div>
              ))}
            </div>
            <dl className="drows">
              {facts.map(([k, val]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <div className="stack dpage">
          {!live && p && (
            <p className="hint">
              Position amounts on this page stay sealed until you reveal them here.{" "}
              <button type="button" className="linkish" onClick={() => setDetailShown(!detailShown)}>
                {detailShown ? "Hide position" : "Reveal position"}
              </button>
            </p>
          )}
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
                  Your minimum APY check runs in your browser first and sends nothing. Two checks are public and stop the
                  transaction. Three run on the encrypted amount. They can't stop it without revealing the amount, so a failed
                  one moves 0 or sends it straight back. Only you can decrypt their result.
                </p>
                {live ? (
                  <ChecksTable checks={allChecks} pro={false} pending />
                ) : (
                  <>
                    <ChecksTable checks={lastChecks ?? (parsed.ok ? preview : allChecks)} pro={pro} pending={!lastChecks && !parsed.ok} />
                    <p className="hint" style={{ marginTop: 10 }}>
                      {lastChecks ? "Result of your last try." : parsed.ok ? `Preview for ${amt(parsed.value)}.` : "Preview resets to the vault minimum until you type a valid amount in the deposit sheet."}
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
                <h3 className="sub-h">Mainnet route · planned, not live</h3>
                <p className="hint">
                  On testnet nothing is invested: the strategy is a mock. On BNB Chain mainnet, each bucket would go here. These
                  protocols are not connected to this vault today. Zama plans its BNB Chain mainnet for Q1 2027. Lattice's
                  mainnet route waits on it. Lattice is not a Zama launch partner.
                </p>
                <table className="ptable route">
                  <tbody>
                    {v.mainnetRoute.map((m) => (
                      <tr key={m.bucket}>
                        <td>{m.bucket}</td>
                        <td>
                          {m.route}
                          {m.route.startsWith("Venus") && (
                            <span className="hint">
                              {" "}
                              Checked on testnet {VENUS_TESTNET.date}: plain test USDT supplied and redeemed in full (
                              <TxLink hash={VENUS_TESTNET.supplyTx} label="supply" /> ·{" "}
                              <TxLink hash={VENUS_TESTNET.redeemTx} label="redeem" />
                              ). That market's testnet rate is 0%. Not connected to this vault.
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="hint">
                  What would be public on mainnet: the vault's total moving into each protocol, and when. Protocols like Venus
                  see the amounts they receive. Your own share stays encrypted. The weights stay behind the commitment until a
                  rebalance moves funds.
                </p>
                {pro ? (
                  <CommitmentCheck v={v} />
                ) : (
                  <More label="Check the hidden strategy">
                    <CommitmentCheck v={v} />
                  </More>
                )}
              </>
            )}
            {tab === "privacy" &&
              (pro ? (
                <AclTable v={v} />
              ) : (
                <>
                  <p className="hint">
                    Who can read your position: {readersText(v)}. Everyone else sees that you deposited, which vault and when,
                    not how much.
                  </p>
                  <dl className="kv terms">
                    <dt>Vault auditor</dt>
                    <dd>
                      <AuditorName v={v} />
                      {v.auditor ? ". Named by the vault before you deposit. Permanent for this vault." : ". This vault names nobody."}
                    </dd>
                    <dt>Shared access</dt>
                    <dd>Only if you grant it, in Portfolio. It ends on the date you pick, and you can revoke it sooner.</dd>
                  </dl>
                </>
              ))}
            {tab === "terms" && (
              <>
                <MaterialTerms v={v} />
                <p className="hint">
                  Exit takes your whole position and its simulated yield, minus the {pct(v.exitFeeBps)} exit fee, after the{" "}
                  {lockLabel(v.lockSeconds)} lock. Exit before the lock ends is refused. Exit after the lock is never blocked. A short
                  reserve pays principal and 0 yield, never part.
                </p>
                <SimChart v={v} />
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
          <VaultFacts v={v} depositors={depositorsText(v.id)} />
          {pro && !live && (
            <More label="Curator controls (sample)">
              <label className="chk">
                <input type="checkbox" checked={!!paused[v.id]} onChange={(e) => { setPaused({ ...paused, [v.id]: e.target.checked }); setLast(null); }} />{" "}
                Pause new deposits
              </label>
              <label className="chk">
                <input type="checkbox" checked={reserveShort} onChange={(e) => { setReserveShort(e.target.checked); setLast(null); }} /> Reserve runs short
              </label>
              {clockBar}
            </More>
          )}
        </div>

        </div>
        {wide && (
          <aside className="panel" aria-label={`Deposit into or exit ${v.name}`}>
            <div className="seg ptabs" role="group" aria-label="Action">
              <button type="button" aria-pressed={pane === "deposit"} onClick={() => setSheet("deposit")}>Deposit</button>
              <button type="button" aria-pressed={pane === "exit"} onClick={() => setSheet("exit")}>Exit</button>
            </div>
            {paneBody}
            <p className="pfoot">Your deposit amount is encrypted in this browser. Shielding USDC into cUSDC is public.</p>
          </aside>
        )}
        </div>

        {!wide && (
          <div className="actbar">
            <button type="button" className="act-in" onClick={() => setSheet("deposit")}>
              Deposit
            </button>
            <button type="button" className="act-out" onClick={() => setSheet("exit")}>
              Exit
            </button>
          </div>
        )}
        {!wide && sheet && (
          <Sheet title={`${sheet === "deposit" ? "Deposit into" : "Exit"} ${v.name}`} onClose={() => { setSheet(null); setBalanceShown(false); setExitShown(false); }}>
            {paneBody}
          </Sheet>
        )}
      </>
    );
  }

  // ================================================================= catalogue
  const match = (x: VaultTerms, f: Filter) =>
    f === "open" ? !x.gated : f === "approved" ? x.gated : f === "low" ? x.risk === "Low" : true;
  const order: Record<Sort, (a: VaultTerms, b: VaultTerms) => number> = {
    apy: (a, b) => b.apyBps - a.apyBps,
    lock: (a, b) => a.lockSeconds - b.lockSeconds || b.apyBps - a.apyBps,
    min: (a, b) => Number(a.minTicket - b.minTicket) || b.apyBps - a.apyBps,
  };
  // The low-risk filter was retired; a saved "low" shows all vaults.
  const fview: Filter = filter === "low" ? "all" : filter;
  // Catalogue order: lowest risk first, so the open vault leads.
  const shownVaults = VAULTS.filter((x) => match(x, fview));
  const filters: { v: Filter; label: string }[] = [
    { v: "all", label: "All" },
    { v: "open", label: "Open to all" },
    { v: "approved", label: "Approved only" },
  ];
  return (
    <>
      <Hero
        art="temple"
        title="Vaults"
        sub="Vaults that keep your position encrypted, built to sit on top of BNB Chain markets. Aphrodite earns real interest from Venus's testnet. The others are mocks with a simulated APY."
      />
      <div className="wrap">
        <div className="vbar">
          <div className="pills" role="tablist" aria-label="Filter vaults">
            {filters.map((f) => (
              <button key={f.v} type="button" role="tab" aria-selected={fview === f.v} onClick={() => setFilter(f.v)}>
                {f.label} <small>{VAULTS.filter((x) => match(x, f.v)).length + (f.v === "approved" ? 0 : 1)}</small>
              </button>
            ))}
          </div>
          <label className="sortsel minsel">
            <span>Your minimum APY</span>
            <select
              value={minApy}
              onChange={(e) => setMinApy(Number(e.target.value))}
              aria-label="Your minimum APY"
              title="Deposits into vaults below it are refused in your browser, before your wallet is asked."
            >
              {MIN_APY_CHOICES.map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "None" : pct(n)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {minApy > 0 && (
          <p className="hint minnote">Vaults under {pct(minApy)} are marked, and a deposit into one is refused in your browser before your wallet is asked.</p>
        )}
        <section className="mkgrid" aria-label="Vaults">
          {fview !== "approved" && <VenusCard onOpen={openVenus} minApy={minApy} inVault={!live && (sv.held > 0n || !!sv.batch)} />}
          {shownVaults.map((x) => (
            <VaultCard key={x.id} v={x} inVault={!live && !!positions[x.id]} below={belowMinApy(x, minApy)} onOpen={() => open(x.id)} onDeposit={() => { open(x.id); setSheet("deposit", x.id); }} />
          ))}
        </section>
        <p className="hint vnote">
          {VENUS.name} earns real testnet interest from Venus. The other vaults invest nothing: their APY is simulated and paid
          from a reserve the curator funds. That you deposited, which vault and when is
          public. The amount is not.
        </p>
      </div>
    </>
  );
}
