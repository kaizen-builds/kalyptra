import { useEffect, useState, type ReactNode } from "react";
import { useConnect, useConnection, useDisconnect, type Connector } from "wagmi";

import { LiveApp, type Tab } from "./components/Live";
import { SampleApp } from "./components/Sample";
import { VaultsApp, type VaultView } from "./components/Vaults";
import { Dashboard } from "./components/Dashboard";
import { Intro, shouldShowIntro } from "./components/Intro";
import { CHAIN, CUSDC_MOCK, EXPLORER, GATE_ADDRESS, USDC_MOCK, REOWN_PROJECT_ID, preferredConnector, warmReown } from "./lib/config";
import { WalletHelp } from "./components/WalletHelp";
import { MODE_KEY, initialMode, modeSearch, type AppMode } from "./lib/mode";

type Meta = { id: Tab; label: string; short: string; title: string; blurb: string };

// Lattice is vaults only. The older payment pages stay in the code so claim
// links already sent still open, but they are not in the nav.
const TABS: Meta[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    short: "Dashboard",
    title: "Dashboard",
    blurb: "Confidential vaults on BNB Chain.",
  },
  {
    id: "vaults",
    label: "Vaults",
    short: "Vaults",
    title: "Vaults",
    blurb: "Earn simulated yield on encrypted cUSDC. Pick a vault, check its terms, deposit in one step.",
  },
  {
    id: "portfolio",
    label: "Portfolio",
    short: "Portfolio",
    title: "Portfolio",
    blurb: "Your positions. Readable by you, a vault auditor where the vault names one, and anyone you share access with.",
  },
  {
    id: "evidence",
    label: "Evidence",
    short: "Evidence",
    title: "Evidence",
    blurb: "What is real, who can read what, and every refusal.",
  },
];
const HIDDEN: Meta[] = [
  {
    id: "claims",
    label: "Claim links",
    short: "Links",
    title: "Claim links",
    blurb: "Open a claim link someone sent you. The amount stays hidden.",
  },
];
const isVaultView = (t: Tab): t is VaultView => t === "vaults" || t === "portfolio" || t === "evidence";

const ICONS: Partial<Record<Tab, ReactNode>> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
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

/** The page a hash names. Nothing, or something unknown, is the dashboard. */
function tabFromHash(h: string): Tab {
  if (h.startsWith("#/claim")) return "claims";
  if (h.startsWith("#/portfolio")) return "portfolio";
  if (h.startsWith("#/evidence")) return "evidence";
  if (h.startsWith("#/vault")) return "vaults";
  return "dashboard";
}

type Mode = AppMode;

/** Wallet chip in the top bar. One wagmi connection drives the whole page. */
function Account({ mode, setMode, helpNonce }: { mode: Mode; setMode: (m: Mode) => void; helpNonce: number }) {
  const { address, chainId, isConnected } = useConnection();
  const { connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const [showHelp, setShowHelp] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  useEffect(() => {
    if (helpNonce > 0) setShowHelp(true);
  }, [helpNonce]);
  useEffect(() => {
    if (mode === "live") warmReown();
  }, [mode]);
  useEffect(() => {
    if (!showHelp) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowHelp(false);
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
          disabled={isPending}
          onClick={() => {
            setShowHelp(false);
            setQrError(null);
            const connector = preferredConnector() as Connector;
            // Reown's QR needs a pairing link from its relay. If none arrives,
            // say so by name instead of leaving a blank QR and "Connecting…".
            let gotUri = false;
            const onMessage = ({ type }: { type: string }) => {
              if (type === "display_uri") gotUri = true;
            };
            const isQr = connector.id === "walletConnect";
            if (isQr) connector.emitter.on("message", onMessage);
            const timer = isQr
              ? window.setTimeout(() => {
                  if (gotUri) return;
                  setQrError(
                    `Reown sent no pairing link to this page within 20 seconds, so no QR can be drawn. Usual causes: ${window.location.host} is not on the Reown project's allowed domains, an ad blocker, or a network that blocks relay.walletconnect.org. You can still open this page inside your wallet app's browser.`,
                  );
                  setShowHelp(true);
                  // Close Reown's window so the button leaves "Connecting…".
                  void connector
                    .getProvider()
                    .then((p) => {
                      const m = (p as { modal?: { closeModal?: () => void; close?: () => void } }).modal;
                      m?.closeModal?.();
                      m?.close?.();
                    })
                    .catch(() => undefined);
                  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
                  void connector.disconnect().catch(() => undefined);
                }, 20_000)
              : 0;
            const done = () => {
              window.clearTimeout(timer);
              if (isQr) connector.emitter.off("message", onMessage);
            };
            connect(
              { connector },
              { onError: () => { done(); setShowHelp(true); }, onSuccess: done },
            );
          }}
        >
          {isPending ? "Connecting…" : error && showHelp ? "Not connected" : (
            <>
              Connect<span className="lg"> wallet</span>
            </>
          )}
        </button>
        {showHelp && (
          <div className="wallet-pop" role="alert">
            {qrError && <p className="qr-err">{qrError}</p>}
            <WalletHelp />
            <button type="button" className="btn sm" onClick={() => setShowHelp(false)}>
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

export default function App() {
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  // A sample claim link (#/claim?sample=1) opens Sample mode; a real one opens Live.
  const claimLink = hash.startsWith("#/claim");
  // Sample survives a reload in this tab. The URL carries it too, so a copied
  // sample link does not silently become a disconnected live page.
  const storedMode = (() => {
    try { return window.sessionStorage.getItem(MODE_KEY); } catch { return null; }
  })();
  const [mode, setModeState] = useState<Mode>(() =>
    initialMode(window.location.search, hash, storedMode),
  );
  const [walletHelpNonce, setWalletHelpNonce] = useState(0);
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
  const { connect } = useConnect();
  const [intro, setIntro] = useState(shouldShowIntro);
  const active = [...TABS, ...HIDDEN].find((t) => t.id === tab) ?? TABS[0];

  const go = (t: Tab) => {
    setTab(t);
    if (t === "dashboard" || isVaultView(t)) {
      try { history.pushState(null, "", `#/${t}`); } catch { /* file preview */ }
    }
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
      {intro && (
        <Intro
          onDone={(choice) => {
            setIntro(false);
            if (choice === "sample") setMode("sample");
            if (choice === "wallet") {
              setMode("live");
              connect({ connector: preferredConnector() }, { onError: () => setWalletHelpNonce((n) => n + 1) });
            }
          }}
        />
      )}
      <header className="abar">
        <div className="abar-in">
          <Lockup />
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
          <div className="abar-r">
            <span className="net">
              <i aria-hidden="true" />
              BNB testnet
            </span>
            <Account mode={mode} setMode={setMode} helpNonce={walletHelpNonce} />
          </div>
        </div>
      </header>

      <main className="amain">
        {tab === "dashboard" ? (
          <Dashboard sample={mode === "sample"} goSample={() => setMode("sample")} />
        ) : isVaultView(tab) ? (
          <VaultsApp view={tab} live={mode === "live"} go={go} goSample={() => setMode("sample")} />
        ) : (
          <div className="wrap">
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
          </div>
        )}

        <footer className="wrap foot-note">
          <p>
            Testnet only, unaudited. Strategies are mocks. cUSDC wrapper{" "}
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
            ·{" "}
            <button type="button" className="linkish" onClick={() => setIntro(true)}>
              Replay intro
            </button>{" "}
            · <a href="/">Back to site</a>
          </p>
          <p>
            Lattice: confidential vaults, built to sit on top of BNB Chain markets. Made with Zama FHE for the BNB Privacy Hackathon, Zama track.{" "}
            <span className="build-stamp" data-testid="build-stamp">Build {__BUILD_ID__.slice(0, 12)}{REOWN_PROJECT_ID ? ` · Reown ${REOWN_PROJECT_ID.slice(0, 4)}…${REOWN_PROJECT_ID.slice(-4)}` : " · no Reown ID"}</span>
          </p>
        </footer>
      </main>
    </div>
  );
}
