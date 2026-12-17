import { useMemo, useState } from "react";
import { useConnection } from "wagmi";

import { LiveApp, type Tab } from "./components/Live";
import { CHAIN, CUSDC_MOCK, EXPLORER, USDC_MOCK, VAULT_ADDRESS } from "./lib/config";
import { parsePayrollCsv } from "./lib/csv";

const TABS: { id: Tab; label: string; art: string; alt: string; blurb: string }[] = [
  {
    id: "balance",
    label: "Balance",
    art: "/art/discobolus.png",
    alt: "The Discobolus printed as a green halftone",
    blurb: "Shield USDC into an encrypted balance only you can read.",
  },
  {
    id: "send",
    label: "Send",
    art: "/art/send.png",
    alt: "A classical hand holding a letter, green halftone",
    blurb: "Pay one person without publishing the amount.",
  },
  {
    id: "payroll",
    label: "Payroll",
    art: "/art/payroll.png",
    alt: "Atlas carrying the world, green halftone",
    blurb: "Pay a whole team from a CSV. Salaries stay encrypted.",
  },
  {
    id: "claims",
    label: "Claim links",
    art: "/art/bust.png",
    alt: "A classical Greek bust, green halftone",
    blurb: "Send an expiring link; the recipient redeems privately.",
  },
  {
    id: "prove",
    label: "Prove",
    art: "/art/scale.png",
    alt: "Scales of justice, green halftone",
    blurb: "Prove you hold at least X. Reveal yes or no, nothing else.",
  },
];

/**
 * Connected-wallet pill in the header, visible in both Sample and Live
 * modes. One wagmi connection drives the whole page, so the top of the
 * page always reflects it — connecting inside the app must never leave
 * the home/header looking disconnected. Clicking jumps back to Live.
 * Renders nothing when no wallet is connected (Sample needs none).
 */
function HeaderWallet({ onOpenLive }: { onOpenLive: () => void }) {
  const { address, chainId, isConnected } = useConnection();
  if (!isConnected || !address) return null;
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;
  const network = chainId === CHAIN.id ? "BSC testnet" : "wrong network";
  return (
    <button
      type="button"
      className="tag wallet-pill"
      onClick={onOpenLive}
      title={`Connected as ${address} — open Live mode`}
    >
      {short} · {network}
    </button>
  );
}

export default function App() {
  const claimLink = typeof window !== "undefined" && window.location.hash.startsWith("#/claim");
  const [mode, setMode] = useState<"sample" | "live">(claimLink ? "live" : "sample");
  const [tab, setTab] = useState<Tab>(claimLink ? "claims" : "balance");
  const active = TABS.find((t) => t.id === tab)!;

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>Kalyptra</span>
          <span className="tag">BSC testnet</span>
        </div>
        <div className="top-actions">
          <HeaderWallet onOpenLive={() => setMode("live")} />
          <div className="mode-toggle" role="tablist" aria-label="Mode">
          <button
            role="tab"
            aria-selected={mode === "sample"}
            className={mode === "sample" ? "on" : ""}
            onClick={() => setMode("sample")}
          >
            Sample account
          </button>
          <button
            role="tab"
            aria-selected={mode === "live"}
            className={mode === "live" ? "on" : ""}
            onClick={() => setMode("live")}
          >
            Live · BSC testnet
          </button>
          </div>
        </div>
      </header>

      <section className="hero">
        <div>
          <h1>
            Your salary is nobody's
            <br />
            business. <em>Veiled, on-chain.</em>
          </h1>
          <p>
            Kalyptra (κάλυπτρα, “veil”) keeps USDC balances and payment amounts encrypted on BNB
            Smart Chain with Zama FHE. If amounts were public, payroll, claim links and
            proof-of-funds would break — so they aren't. Addresses and timing stay public; the
            numbers don't.
          </p>
          <p className="hint">
            {mode === "sample"
              ? "You're in the sample account: a labelled simulation, no wallet, no chain. Switch to Live for the real testnet flow."
              : "Live mode: real transactions on BSC testnet (97) against Zama's official cUSDC wrapper."}
          </p>
        </div>
        <img className="hero-art" src={active.art} alt={active.alt} />
      </section>

      <nav className="tabs" aria-label="Features">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? "on" : ""}
            aria-current={tab === t.id}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <p className="blurb">{active.blurb}</p>

      <main className="card">
        {mode === "sample" ? <SampleApp tab={tab} /> : <LiveApp tab={tab} />}
      </main>

      <section className="who">
        <h2>Who can decrypt what</h2>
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
            <tr><td>Send / salary / claim amounts</td><td>Yes</td><td>Sender and recipient, each their own</td></tr>
            <tr><td>Proof-of-funds result</td><td>One bit revealed</td><td>Everyone — yes/no only, never the balance</td></tr>
            <tr><td>Addresses, timing, payroll roster, claim existence</td><td>No</td><td>Everyone (amount-privacy, not anonymity)</td></tr>
            <tr><td>Shield / unshield amounts</td><td>No</td><td>Everyone — privacy lives between entry and exit</td></tr>
          </tbody>
        </table>
      </section>

      <footer>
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
        <p>Built with Zama FHE for the BNB Chain Privacy Hackathon, Zama track (Season 6).</p>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sample mode: a clearly-labelled, local simulation so a judge can walk the
// whole loop in two minutes with no wallet. No fake transaction hashes, no
// pretending — every number here is sample data.

function SampleBadge() {
  return <span className="tag sample">SAMPLE — not on-chain</span>;
}

function SampleApp({ tab }: { tab: Tab }) {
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
      <div className="row spread">
        <span className="mono">sample account · 0x5a…mple</span>
        <SampleBadge />
      </div>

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
              setClaimLink(`${window.location.origin}/#/claim?secret=sample-secret&key=sample-key`);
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
          <img className="prove-art" src="/art/prove.png" alt="A classical statue with scales, green halftone" />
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
        Sample balance: {revealed ? fmt(balance) : "••••••"} cUSDC · Switch to{" "}
        <strong>Live · BSC testnet</strong> for real encrypted transactions.
      </p>
    </div>
  );
}
