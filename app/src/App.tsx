import { useMemo, useState, type ReactNode } from "react";
import { useConnection } from "wagmi";

import { LiveApp, type Tab } from "./components/Live";
import { CHAIN, CUSDC_MOCK, EXPLORER, USDC_MOCK, VAULT_ADDRESS } from "./lib/config";
import { parsePayrollCsv } from "./lib/csv";

const TABS: { id: Tab; label: string; short: string; title: string; blurb: string }[] = [
  {
    id: "balance",
    label: "Balance",
    short: "Home",
    title: "Balance",
    blurb: "Shield USDC into an encrypted balance only you can read.",
  },
  {
    id: "send",
    label: "Send",
    short: "Send",
    title: "Send",
    blurb: "Pay one person without publishing the amount.",
  },
  {
    id: "payroll",
    label: "Payroll",
    short: "Payroll",
    title: "Payroll",
    blurb: "Pay a whole team from a CSV. Salaries stay encrypted.",
  },
  {
    id: "claims",
    label: "Claim links",
    short: "Links",
    title: "Claim links",
    blurb: "Send an expiring link. The amount stays encrypted. Treat the link like cash.",
  },
  {
    id: "prove",
    label: "Prove funds",
    short: "Prove",
    title: "Prove funds",
    blurb: "Prove you hold at least X. Reveal yes or no, nothing else.",
  },
];

const ICONS: Record<Tab, ReactNode> = {
  balance: <path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z" />,
  send: (
    <>
      <path d="M4 12 20 4l-6 16-3-7z" />
      <path d="M11 13l9-9" />
    </>
  ),
  payroll: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <circle cx="17" cy="9.5" r="2.5" />
      <path d="M3 19c.6-3.5 2.8-5.5 6-5.5s5.4 2 6 5.5M15.5 14c2.8 0 4.8 1.6 5.5 5" />
    </>
  ),
  claims: (
    <>
      <path d="M10 14a4 4 0 0 1 0-5.6l2.4-2.4a4 4 0 0 1 5.6 5.6L16.5 13" />
      <path d="M14 10a4 4 0 0 1 0 5.6L11.6 18A4 4 0 0 1 6 12.4L7.5 11" />
    </>
  ),
  prove: (
    <>
      <path d="M12 3l7 2.7V11c0 4.8-3 7.9-7 9.5C8 18.9 5 15.8 5 11V5.7z" />
      <path d="M9 11.5l2.2 2.2L15.5 9.5" />
    </>
  ),
};

function Icon({ tab }: { tab: Tab }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[tab]}
    </svg>
  );
}

function Mark() {
  return (
    <svg viewBox="-6 -6 76 76" aria-hidden="true">
      <g fill="currentColor">
        <path d="M 35.33 12.38 A 7.88 7.88 0 0 1 41.80 0.00 L 58.26 0.00 A 6.24 6.24 0 0 1 63.17 10.10 L 48.38 28.91 A 0.98 0.98 0 0 1 46.81 28.86 Z" />
        <path d="M 12.38 28.81 A 7.88 7.88 0 0 1 0.00 22.34 L 0.00 5.88 A 6.24 6.24 0 0 1 10.10 0.97 L 28.91 15.76 A 0.98 0.98 0 0 1 28.86 17.33 Z" />
        <path d="M 28.81 51.76 A 7.88 7.88 0 0 1 22.34 64.14 L 5.88 64.14 A 6.24 6.24 0 0 1 0.97 54.04 L 15.76 35.23 A 0.98 0.98 0 0 1 17.33 35.28 Z" />
        <path d="M 51.76 35.33 A 7.88 7.88 0 0 1 64.14 41.80 L 64.14 58.26 A 6.24 6.24 0 0 1 54.04 63.17 L 35.23 48.38 A 0.98 0.98 0 0 1 35.28 46.81 Z" />
        <path d="M 29.13 18.13 A 1.75 1.75 0 0 1 31.59 17.83 L 46.00 29.14 A 1.75 1.75 0 0 1 46.30 31.60 L 35.01 46.00 A 1.75 1.75 0 0 1 32.55 46.30 L 18.14 35.01 A 1.75 1.75 0 0 1 17.84 32.55 Z" />
      </g>
    </svg>
  );
}

/** Kalyptra mark + name, with the "Powered by ZAMA" lockup beside it. */
function Lockup() {
  return (
    <div className="lock">
      <a className="logo" href="/" aria-label="Kalyptra home">
        <Mark />
        <span>Kalyptra</span>
      </a>
      <span className="zby">
        Powered by <b>ZAMA</b>
      </span>
    </div>
  );
}

type Mode = "sample" | "live";

function ModeSwitch({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  return (
    <div className="seg" role="group" aria-label="Mode">
      <button type="button" aria-pressed={mode === "sample"} onClick={() => setMode("sample")}>
        Sample
      </button>
      <button type="button" aria-pressed={mode === "live"} onClick={() => setMode("live")}>
        Live
      </button>
    </div>
  );
}

/**
 * Network / wallet box. One wagmi connection drives the whole page, so
 * this always reflects it, in both Sample and Live modes.
 */
function NetBox({ mode }: { mode: Mode }) {
  const { address, chainId, isConnected } = useConnection();
  const connected = isConnected && !!address;
  const wrong = connected && chainId !== CHAIN.id;
  return (
    <div className={`net${wrong ? " wrong" : ""}`}>
      <i />
      <div>
        {connected ? `${address.slice(0, 6)}…${address.slice(-4)}` : mode === "live" ? "No wallet connected" : "Sample account"}
        <span>{wrong ? "Wrong network: switch to BSC testnet" : mode === "live" || connected ? "BNB Chain testnet · 97" : "Simulated, nothing on-chain"}</span>
      </div>
    </div>
  );
}

export default function App() {
  const claimLink = typeof window !== "undefined" && window.location.hash.startsWith("#/claim");
  // The site's "Sample account" button opens /app/?sample=1; "Open app" opens Live.
  const wantsSample =
    !claimLink && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("sample");
  const [mode, setMode] = useState<Mode>(wantsSample ? "sample" : "live");
  const [tab, setTab] = useState<Tab>(claimLink ? "claims" : "balance");
  const active = TABS.find((t) => t.id === tab)!;

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="shell">
      <aside className="side">
        <Lockup />
        <nav className="grp" aria-label="App">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className="nv"
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => go(t.id)}
            >
              <Icon tab={t.id} />
              {t.label}
            </button>
          ))}
        </nav>
        <div className="foot">
          <span className="lbl">Mode</span>
          <ModeSwitch mode={mode} setMode={setMode} />
          <NetBox mode={mode} />
          <a className="txt" href="/">
            ← Back to site
          </a>
        </div>
      </aside>

      <header className="mtop">
        <Lockup />
        <ModeSwitch mode={mode} setMode={setMode} />
      </header>

      <main className="main">
        <div className="ph">
          <div>
            <h1>{active.title}</h1>
            <p>{active.blurb}</p>
          </div>
          <span className={`chip${mode === "sample" ? " smp" : ""}`}>
            {mode === "sample" ? "Sample · not on-chain" : "Live · BNB Chain testnet"}
          </span>
        </div>

        <section className="card">
          {mode === "sample" ? <SampleApp tab={tab} goLive={() => setMode("live")} /> : <LiveApp tab={tab} />}
        </section>

        <section className="who">
          <h2>Who can see what</h2>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Encrypted?</th>
                  <th>Who can read it</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Your cUSDC balance</td><td>Yes</td><td>Only you</td></tr>
                <tr><td>Send, salary and claim amounts</td><td>Yes</td><td>Sender and recipient, each their own</td></tr>
                <tr><td>Proof-of-funds result</td><td>One bit revealed</td><td>Everyone, yes or no only, never the balance</td></tr>
                <tr><td>Addresses, timing, payroll roster, claim existence</td><td>No</td><td>Everyone (amounts are hidden, not identities)</td></tr>
                <tr><td>Shield and unshield amounts</td><td>No</td><td>Everyone: privacy lives between entry and exit</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <footer className="foot-note">
          <p>
            Testnet only, unaudited. cUSDC wrapper{" "}
            <a href={`${EXPLORER}/address/${CUSDC_MOCK}`} target="_blank" rel="noreferrer">
              {CUSDC_MOCK.slice(0, 10)}…
            </a>{" "}
            · USDCMock{" "}
            <a href={`${EXPLORER}/address/${USDC_MOCK}`} target="_blank" rel="noreferrer">
              {USDC_MOCK.slice(0, 10)}…
            </a>
            {VAULT_ADDRESS ? (
              <>
                {" "}· KalyptraVault{" "}
                <a href={`${EXPLORER}/address/${VAULT_ADDRESS}`} target="_blank" rel="noreferrer">
                  {VAULT_ADDRESS.slice(0, 10)}…
                </a>
              </>
            ) : (
              <> · KalyptraVault deployment pending (see repo)</>
            )}
          </p>
          <p>Built with Zama FHE for the BNB Privacy Hackathon, Zama track.</p>
        </footer>
      </main>

      <nav className="tabbar" aria-label="App">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => go(t.id)}
          >
            <Icon tab={t.id} />
            {t.short}
          </button>
        ))}
      </nav>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sample mode: a clearly-labelled, local simulation so a judge can walk the
// whole loop in two minutes with no wallet. No fake transaction hashes, no
// pretending — every number here is sample data.

function SampleApp({ tab, goLive }: { tab: Tab; goLive: () => void }) {
  const [balance, setBalance] = useState(4280);
  const [revealed, setRevealed] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [sendTo, setSendTo] = useState("0x1111111111111111111111111111111111111111");
  const [sendAmount, setSendAmount] = useState("120");
  const [csv, setCsv] = useState(
    "address,amount,label\n0x1111111111111111111111111111111111111111,1250.50,Ada\n0x2222222222222222222222222222222222222222,900,Ben\n0x3333333333333333333333333333333333333333,640,Cleo",
  );
  const [claimAmount, setClaimAmount] = useState("75");
  const [claimLink, setClaimLink] = useState<string | null>(null);
  const [threshold, setThreshold] = useState("1000");
  const parsed = useMemo(() => parsePayrollCsv(csv), [csv]);
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2 });

  return (
    <div>
      <p className="mono acct">sample account · 0x5a…mple</p>

      {tab === "balance" && (
        <>
          <div className="balance-card veiled">
            <span className="label">Encrypted cUSDC (sample)</span>
            <strong>{revealed ? fmt(balance) : "••••••"}</strong>
            <button className="btn" onClick={() => setRevealed(!revealed)}>
              {revealed ? "Veil it again" : "Reveal my balance"}
            </button>
            <span className="hint">
              In live mode this is an FHE ciphertext on BSC testnet; revealing signs a decryption
              permit only your wallet can use.
            </span>
          </div>
          <div className="row">
            <button className="btn" onClick={() => { setBalance(balance + 500); setNote("Sample: minted + shielded 500.00. Entry amount would be public on-chain."); }}>
              Mint + shield 500
            </button>
            <button className="btn" onClick={() => { setBalance(Math.max(0, balance - 200)); setNote("Sample: unshielded 200.00. Exit amount would be public on-chain."); }}>
              Unshield 200
            </button>
          </div>
        </>
      )}

      {tab === "send" && (
        <>
          <label className="field">Recipient<input value={sendTo} onChange={(e) => setSendTo(e.target.value)} /></label>
          <label className="field">Amount (cUSDC)<input inputMode="decimal" value={sendAmount} onChange={(e) => setSendAmount(e.target.value)} /></label>
          <button
            className="btn primary"
            onClick={() => {
              const amt = Number(sendAmount) || 0;
              if (amt > balance) return setNote(`Sample: balance is ${fmt(balance)} — on-chain ERC-7984 would silently move only ${fmt(balance)}. Kalyptra warns first.`);
              setBalance(balance - amt);
              setNote(`Sample: sent ${fmt(amt)} privately. An explorer would show the two addresses and no amount.`);
            }}
          >
            Send privately
          </button>
        </>
      )}

      {tab === "payroll" && (
        <>
          <label className="field">
            Payroll CSV (parsed locally; salaries encrypted before any tx in live mode)
            <textarea rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} spellCheck={false} />
          </label>
          {parsed.errors.map((e) => <p key={e} className="status err">{e}</p>)}
          <button
            className="btn primary"
            disabled={parsed.errors.length > 0}
            onClick={() => {
              const total = parsed.lines.reduce((s, l) => s + Number(l.amount), 0);
              if (total > balance) return setNote(`Sample: payroll total ${fmt(total)} exceeds balance ${fmt(balance)}. Lines the vault cannot cover pay exactly zero on-chain, never a silent partial.`);
              setBalance(balance - total);
              setNote(`Sample: paid ${parsed.lines.length} people, total ${fmt(total)}. Each salary encrypted; roster and timing public, amounts not.`);
            }}
          >
            Run payroll
          </button>
        </>
      )}

      {tab === "claims" && (
        <>
          <label className="field">Amount (cUSDC)<input inputMode="decimal" value={claimAmount} onChange={(e) => setClaimAmount(e.target.value)} /></label>
          <button
            className="btn primary"
            onClick={() => {
              const amt = Number(claimAmount) || 0;
              if (amt > balance) return setNote("Sample: not enough balance to escrow that claim.");
              setBalance(balance - amt);
              setClaimLink(`${window.location.origin}${window.location.pathname}#/claim?secret=sample-secret&key=sample-key`);
              setNote(`Sample: escrowed ${fmt(amt)} behind an expiring link. In live mode the secret + one-time signing key live in the link fragment, and redemption is bound to the claimant so a mempool copy is useless.`);
            }}
          >
            Create claim link (7 days)
          </button>
          {claimLink && <label className="field">Sample link<textarea rows={2} readOnly value={claimLink} /></label>}
        </>
      )}

      {tab === "prove" && (
        <>
          <label className="field">Prove balance is at least (cUSDC)<input inputMode="decimal" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></label>
          <button
            className="btn primary"
            onClick={() =>
              setNote(
                `Sample proof: ${balance >= (Number(threshold) || 0) ? "YES" : "NO"} — balance ≥ ${fmt(Number(threshold) || 0)}. Only that bit is revealed; funds lock until the proof expires in live mode.`,
              )
            }
          >
            Prove it
          </button>
        </>
      )}

      {note && <p className="status ok">{note}</p>}
      <p className="hint">
        Sample balance: {revealed ? fmt(balance) : "••••••"} cUSDC ·{" "}
        <button type="button" className="lnk" onClick={goLive}>
          Switch to Live
        </button>{" "}
        for real encrypted transactions on BNB Chain testnet.
      </p>
    </div>
  );
}
