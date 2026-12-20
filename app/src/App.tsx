import { useState, type ReactNode } from "react";
import { useConnection, useDisconnect } from "wagmi";

import { LiveApp, type Tab } from "./components/Live";
import { SampleApp } from "./components/Sample";
import { WhoSees } from "./components/ui";
import { CHAIN, CUSDC_MOCK, EXPLORER, USDC_MOCK, VAULT_ADDRESS } from "./lib/config";

const TABS: { id: Tab; label: string; short: string; title: string; blurb: string }[] = [
  {
    id: "balance",
    label: "Home",
    short: "Home",
    title: "Home",
    blurb: "Your private balance and what you can do with it.",
  },
  {
    id: "send",
    label: "Send",
    short: "Send",
    title: "Send",
    blurb: "Pay any wallet on BNB Chain. The amount stays hidden.",
  },
  {
    id: "payroll",
    label: "Payroll",
    short: "Payroll",
    title: "Payroll",
    blurb: "Pay your whole team at once. Nobody can look up who got what.",
  },
  {
    id: "claims",
    label: "Claim links",
    short: "Links",
    title: "Claim links",
    blurb: "Send money as a link that expires. The amount stays hidden. Treat the link like cash.",
  },
  {
    id: "prove",
    label: "Prove funds",
    short: "Prove",
    title: "Prove funds",
    blurb: "Show you hold at least an amount. They see yes or no, never your balance.",
  },
  {
    id: "vaults",
    label: "Vaults",
    short: "Vaults",
    title: "Vaults",
    blurb: "Earn simulated yield on hidden balances. Mock strategies, testnet only.",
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
  vaults: (
    <>
      <path d="M3 9.5 12 4l9 5.5H3z" />
      <path d="M5 9.5V18M9.7 9.5V18M14.3 9.5V18M19 9.5V18M3 20h18" />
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
  const { disconnect } = useDisconnect();
  const connected = isConnected && !!address;
  const wrong = connected && chainId !== CHAIN.id;
  return (
    <div className={`net${wrong ? " wrong" : ""}`}>
      <i />
      <div>
        {connected ? `${address.slice(0, 6)}…${address.slice(-4)}` : mode === "live" ? "No wallet connected" : "Sample account"}
        <span>{wrong ? "Wrong network: switch to BNB Chain testnet" : mode === "live" || connected ? "BNB Chain testnet" : "Simulated, nothing on-chain"}</span>
      </div>
      {connected && (
        <button type="button" className="lnk" onClick={() => disconnect()}>
          Disconnect
        </button>
      )}
    </div>
  );
}

export default function App() {
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  // A sample claim link (#/claim?sample=1) opens Sample mode; a real one opens Live.
  const sampleClaim = hash.startsWith("#/claim") && hash.includes("sample=1");
  const claimLink = hash.startsWith("#/claim");
  // The site's "Sample account" button opens /app/?sample=1; "Open app" opens Live.
  const wantsSample =
    sampleClaim ||
    (!claimLink && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("sample"));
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
          {mode === "sample" && <span className="chip smp">Sample · nothing on-chain</span>}
        </div>

        <div className="view">
          {mode === "sample" ? (
            <SampleApp tab={tab} goTab={go} goLive={() => setMode("live")} />
          ) : (
            <LiveApp tab={tab} goTab={go} goSample={() => setMode("sample")} />
          )}
        </div>

        {tab === "balance" && <WhoSees />}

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
