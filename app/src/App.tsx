import { useEffect, useState, type ReactNode } from "react";
import { useConnection, useDisconnect } from "wagmi";

import { VaultsApp, type VaultView } from "./components/Vaults";
import { CHAIN, CUSDC_MOCK, EXPLORER, GATE_ADDRESS, USDC_MOCK, hasInjected, warmReown } from "./lib/config";
import { useConnectWallet } from "./components/Connect";
import { SampleBar } from "./components/SampleBar";
import { WalletHelp } from "./components/WalletHelp";
import { readLoop, startLoop } from "./lib/loop";
import { MODE_KEY, SAMPLE_KEY, initialMode, modeSearch, type AppMode } from "./lib/mode";

type Tab = VaultView;
const TABS: { id: Tab; label: string }[] = [
  { id: "vaults", label: "Vaults" },
  { id: "portfolio", label: "Portfolio" },
  { id: "evidence", label: "Evidence" },
];

const ICONS: Record<Tab, ReactNode> = {
  vaults: (
    <>
      <path d="M3 9.5 12 4l9 5.5H3z" />
      <path d="M5 9.5V18M9.7 9.5V18M14.3 9.5V18M19 9.5V18M3 20h18" />
    </>
  ),
  portfolio: (
    <>
      <rect x="3.5" y="7" width="17" height="12.5" />
      <path d="M9 7V4.5h6V7M3.5 12.5h17" />
    </>
  ),
  evidence: (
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

/** Lattice mark + name, with the "Powered by ZAMA" lockup beside it. */
function Lockup() {
  return (
    <div className="lock">
      <a className="logo" href="/" aria-label="Lattice home">
        <Mark />
        <span>Lattice</span>
      </a>
      <span className="zby">
        Powered by <b>ZAMA</b>
      </span>
    </div>
  );
}

/** The page a hash names. Nothing, or something unknown, is the vault list. */
function tabFromHash(h: string): Tab {
  if (h.startsWith("#/portfolio")) return "portfolio";
  if (h.startsWith("#/evidence")) return "evidence";
  return "vaults";
}

type Mode = AppMode;

/** Wallet chip in the top bar. One wagmi connection drives the whole page. */
function Account({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const { address, chainId, isConnected } = useConnection();
  const w = useConnectWallet();
  const { disconnect } = useDisconnect();
  const showHelp = !!w.problem;
  useEffect(() => {
    if (mode === "live") warmReown();
  }, [mode]);
  useEffect(() => {
    if (!showHelp) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && w.clear();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showHelp]);
  if (mode === "sample")
    return (
      <button type="button" className="acct" title="Leave the sample account" onClick={() => setMode("live")}>
        Sample<span className="lg"> account</span> <span aria-hidden="true">×</span>
      </button>
    );
  if (!isConnected || !address)
    return (
      <>
        <button
          type="button"
          className="acct btnish"
          disabled={w.isPending}
          onClick={() => w.start()}
        >
          {w.isPending ? "Connecting…" : <>Connect<span className="lg"> wallet</span></>}
        </button>
        {w.problem && (
          <div className="wallet-pop" role="alert">
            <p className="qr-err">{w.problem}</p>
            {!hasInjected() && <WalletHelp />}
            <button type="button" className="btn sm" onClick={w.clear}>
              Close
            </button>
          </div>
        )}
      </>
    );
  return (
    <button type="button" className={`acct btnish${chainId !== CHAIN.id ? " wrong" : ""}`} title="Disconnect" onClick={() => disconnect()}>
      {chainId !== CHAIN.id ? "Wrong network" : `${address.slice(0, 6)}…${address.slice(-4)}`}
    </button>
  );
}

/** The way in for a visitor with no wallet. Gone once one is connected. */
function TryIt({ onSample }: { onSample: () => void }) {
  const { isConnected } = useConnection();
  if (isConnected) return null;
  return (
    <div className="wrap tryit">
      <p>New here? A sample account runs the whole loop in your browser.</p>
      <button type="button" className="btn sm" onClick={onSample}>Try it without a wallet</button>
    </div>
  );
}

export default function App() {
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  // Sample survives a reload in this tab. The URL carries it too, so a copied
  // sample link does not silently become a disconnected live page.
  const storedMode = (() => {
    try { return window.sessionStorage.getItem(MODE_KEY); } catch { return null; }
  })();
  const [mode, setModeState] = useState<Mode>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("judge")) {
      // The judge link starts the loop once; a reload carries on from there.
      if (readLoop() === null) startLoop();
      params.delete("judge");
      history.replaceState(null, "", `${window.location.pathname}${modeSearch(params.toString(), "sample")}${window.location.hash}`);
    }
    return initialMode(window.location.search, storedMode);
  });
  // A new key starts the sample again from its first state.
  const [run, setRun] = useState(0);
  const resetSample = () => {
    try { window.sessionStorage.removeItem(SAMPLE_KEY); } catch { /* private mode: state still resets */ }
    setRun(run + 1);
  };
  const setMode = (next: Mode) => {
    setModeState(next);
    try {
      if (next === "sample") window.sessionStorage.setItem(MODE_KEY, "sample");
      else window.sessionStorage.removeItem(MODE_KEY);
      const url = `${window.location.pathname}${modeSearch(window.location.search, next)}${window.location.hash}`;
      history.replaceState(null, "", url);
    } catch { /* private mode: mode still changes for this page */ }
  };
  // Deep links: #/portfolio, #/evidence, #/vault/hestia (the vault itself opens in VaultsApp).
  const [tab, setTab] = useState<Tab>(() => tabFromHash(hash));

  const go = (t: Tab) => {
    setTab(t);
    try { history.pushState(null, "", `#/${t}`); } catch { /* file preview */ }
    window.scrollTo({ top: 0 });
  };
  // Manual hash edits and Back/Forward switch tabs without a reload.
  useEffect(() => {
    const onHash = () => setTab(tabFromHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, []);

  return (
    <div className="ashell">
      <header className="abar">
        <div className="abar-in">
          <Lockup />
          <nav className="tabbar" aria-label="App">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => {
                  go(t.id);
                  // Closes an open vault when "Vaults" is pressed from inside one.
                  window.dispatchEvent(new PopStateEvent("popstate"));
                }}
              >
                <Icon tab={t.id} />
                {t.label}
              </button>
            ))}
          </nav>
          <div className="abar-r">
            <span className="net">
              <i aria-hidden="true" />
              BNB testnet
            </span>
            <Account mode={mode} setMode={setMode} />
          </div>
        </div>
      </header>

      <main className="amain">
        {mode === "sample" ? <SampleBar onReset={resetSample} /> : tab === "vaults" && <TryIt onSample={() => setMode("sample")} />}
        <VaultsApp key={run} view={tab} live={mode === "live"} go={go} goSample={() => setMode("sample")} />

        <footer className="wrap foot-note">
          <p>
            Testnet only, unaudited. Strategies are mocks, except Aphrodite. cUSDC wrapper{" "}
            <a href={`${EXPLORER}/address/${CUSDC_MOCK}`} target="_blank" rel="noreferrer">
              {CUSDC_MOCK.slice(0, 10)}…
            </a>{" "}
            · USDCMock{" "}
            <a href={`${EXPLORER}/address/${USDC_MOCK}`} target="_blank" rel="noreferrer">
              {USDC_MOCK.slice(0, 10)}…
            </a>{" "}
            · Vault contract{" "}
            <a href={`${EXPLORER}/address/${GATE_ADDRESS}`} target="_blank" rel="noreferrer">
              {GATE_ADDRESS.slice(0, 10)}…
            </a>{" "}
            · <a href="/">Back to site</a>
          </p>
          <p>
            Made with Zama FHE for the BNB Privacy Hackathon, Zama track.{" "}
            <span className="build-stamp" data-testid="build-stamp">Build {__BUILD_ID__.slice(0, 12)}</span>
          </p>
        </footer>
      </main>
    </div>
  );
}
