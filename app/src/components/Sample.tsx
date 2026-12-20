// Sample mode: a clearly labelled local simulation, so anyone can walk the
// whole flow in two minutes with no wallet. Nothing here touches the chain:
// no transactions, no transaction hashes, every number is sample data.
import { useMemo, useState, type ReactNode } from "react";

import { fromBaseUnits, parsePayrollCsv, parseUsdcAmount, toBaseUnits } from "../lib/csv";
import type { Tab } from "./Live";
import { AmountField, Choice, Dots, I, More, Sheet, initials } from "./ui";
import { SampleVaults } from "./Vaults";

const SAMPLE_CSV =
  "address,amount,label\n0x1111111111111111111111111111111111111111,1250.50,Ada Okafor\n0x2222222222222222222222222222222222222222,900,Ben Mensah\n0x3333333333333333333333333333333333333333,640,Cleo Park";
const RECIPIENT = "0x5e19a3b0c2d14f7e8a9b6c1d2e3f40a5b6c7c044";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

function Note({ children }: { children: ReactNode }) {
  return children ? <p className="status ok">{children}</p> : null;
}

function Err({ check }: { check: { ok: true } | { ok: false; error: string } }) {
  return check.ok ? null : <p className="err">{check.error}</p>;
}

export function SampleApp({ tab, goTab, goLive }: { tab: Tab; goTab: (t: Tab) => void; goLive: () => void }) {
  const [priv, setPriv] = useState(4_280_000_000n);
  const [wallet, setWallet] = useState(1_250_000_000n);
  const [vault, setVault] = useState(0n);
  const [shown, setShown] = useState(false);

  const common = { priv, setPriv, wallet, setWallet, vault, setVault, shown, setShown };

  return (
    <>
      {tab === "balance" && <SampleHome {...common} goTab={goTab} />}
      {tab === "send" && <SampleSend {...common} />}
      {tab === "payroll" && <SamplePayroll {...common} />}
      {tab === "claims" && <SampleClaims {...common} />}
      {tab === "prove" && <SampleProve {...common} />}
      {tab === "vaults" && <SampleVaults priv={priv} setPriv={setPriv} />}
      <p className="foot-note">
        This is a sample.{" "}
        <button type="button" className="lnk" onClick={goLive}>
          Switch to Live
        </button>{" "}
        for real encrypted transactions on BNB Chain testnet.
      </p>
    </>
  );
}

type S = {
  priv: bigint;
  setPriv: (v: bigint) => void;
  wallet: bigint;
  setWallet: (v: bigint) => void;
  vault: bigint;
  setVault: (v: bigint) => void;
  shown: boolean;
  setShown: (v: boolean) => void;
};

function SampleHome({ priv, setPriv, wallet, setWallet, shown, setShown, goTab }: S & { goTab: (t: Tab) => void }) {
  const [sheet, setSheet] = useState<"mint" | "shield" | "unshield" | null>(null);
  const [amount, setAmount] = useState("100");
  const [note, setNote] = useState<string | null>(null);
  const amt = parseUsdcAmount(amount);
  const open = (k: "mint" | "shield" | "unshield", def: string) => {
    setAmount(def);
    setNote(null);
    setSheet(k);
  };
  const close = () => setSheet(null);

  const act = () => {
    if (!amt.ok) return;
    const v = amt.value;
    if (sheet === "mint") {
      setWallet(wallet + v);
      setNote(`Sample: ${fromBaseUnits(v)} test USDC added to your wallet.`);
    } else if (sheet === "shield") {
      if (v > wallet) return setNote("Sample: that's more than your wallet holds.");
      setWallet(wallet - v);
      setPriv(priv + v);
      setNote(`Sample: ${fromBaseUnits(v)} is now private. On-chain, this deposit amount is public.`);
    } else if (sheet === "unshield") {
      if (v > priv) return setNote("Sample: that's more than your private balance.");
      setPriv(priv - v);
      setWallet(wallet + v);
      setNote(`Sample: cashed out ${fromBaseUnits(v)}. On-chain, the cash-out amount is public.`);
    }
  };

  const titles = { mint: "Get test USDC", shield: "Add funds", unshield: "Cash out" } as const;
  const buttons = { mint: "Get test USDC", shield: "Add privately", unshield: "Cash out" } as const;
  const hints = {
    mint: "Free test USDC. It lands in your wallet, where anyone can see it.",
    shield: "Move USDC from your wallet into your private balance. This step is public, like any deposit. After that, amounts are hidden.",
    unshield: "Move money from your private balance back to your wallet as USDC. The amount you cash out is public.",
  } as const;

  return (
    <>
      <section className="card bal" aria-label="Balances">
        <div>
          <div className="top">
            <span className="lbl">Private balance</span>
            <span className="chip">
              <I n="lock" />
              Only you
            </span>
          </div>
          <div className="num">
            {shown ? (
              <>
                {fromBaseUnits(priv)}
                <small>cUSDC</small>
              </>
            ) : (
              <Dots />
            )}
          </div>
          <div>
            <button type="button" className="txt" onClick={() => setShown(!shown)}>
              <I n="eye" />
              {shown ? "Hide again" : "Reveal"}
            </button>
          </div>
          <p className="note">Stored on-chain encrypted. In Live mode, revealing asks your wallet to sign once.</p>
        </div>
        <div>
          <div className="top">
            <span className="lbl">In your wallet</span>
            <span className="chip pub">Public</span>
          </div>
          <div className="num">
            {fromBaseUnits(wallet)}
            <small>USDC</small>
          </div>
          <p className="note">Anyone can see this on the explorer. Add it to your private balance to hide it.</p>
        </div>
      </section>

      <div className="acts">
        <button type="button" className="act" onClick={() => open("mint", "100")}>
          <span className="ic">
            <I n="mint" />
          </span>
          <b>Get test USDC</b>
          <span>Free test money, straight to your wallet.</span>
        </button>
        <button type="button" className="act" onClick={() => open("shield", "500")}>
          <span className="ic">
            <I n="add" />
          </span>
          <b>Add</b>
          <span>Move USDC from your wallet into your private balance.</span>
        </button>
        <button type="button" className="act" onClick={() => goTab("send")}>
          <span className="ic">
            <I n="send" />
          </span>
          <b>Send</b>
          <span>Pay any wallet. The amount stays hidden.</span>
        </button>
        <button type="button" className="act" onClick={() => open("unshield", "200")}>
          <span className="ic">
            <I n="out" />
          </span>
          <b>Cash out</b>
          <span>Move money back to your wallet as USDC.</span>
        </button>
      </div>

      {sheet && (
        <Sheet title={titles[sheet]} onClose={close}>
          <p className="hint">{hints[sheet]}</p>
          <AmountField id="s-amt" label="Amount" value={amount} onChange={setAmount} token={sheet === "unshield" ? "cUSDC" : "USDC"}>
            <p className="hint">
              {sheet === "unshield"
                ? `Private balance: ${shown ? fromBaseUnits(priv) : "hidden"}`
                : `In your wallet: ${fromBaseUnits(wallet)} USDC`}
            </p>
            <Err check={amt} />
          </AmountField>
          <button className="btn primary" disabled={!amt.ok} onClick={act}>
            {buttons[sheet]}
          </button>
          <Note>{note}</Note>
        </Sheet>
      )}
    </>
  );
}

function SampleSend({ priv, setPriv, shown }: S) {
  const [to, setTo] = useState(RECIPIENT);
  const [amount, setAmount] = useState("120");
  const [note, setNote] = useState<string | null>(null);
  const amt = parseUsdcAmount(amount);
  const okTo = /^0x[0-9a-fA-F]{40}$/.test(to);
  return (
    <div className="two">
      <section className="card fcard">
        <div className="f">
          <label className="lbl" htmlFor="s-to">
            To
          </label>
          <input id="s-to" autoComplete="off" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value.trim())} />
          {to !== "" && !okTo && <p className="err">That isn't a wallet address. It starts with 0x and has 42 characters.</p>}
        </div>
        <AmountField id="s-send" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
          <p className="hint">Private balance: {shown ? `${fromBaseUnits(priv)} cUSDC` : "hidden"}</p>
          <Err check={amt} />
        </AmountField>
      </section>
      <aside className="card sum">
        <h3>Before you send</h3>
        <div className="pv">
          <div>
            <span>You send</span>
            <b>{amt.ok ? `${fromBaseUnits(amt.value)} cUSDC` : "—"}</b>
          </div>
          <div>
            <span>To</span>
            <span className="mono">{okTo ? short(to) : "—"}</span>
          </div>
          <div>
            <span>The explorer shows</span>
            <span>Who and when, not how much</span>
          </div>
        </div>
        <button
          className="btn primary"
          disabled={!okTo || !amt.ok}
          onClick={() => {
            if (!amt.ok) return;
            if (amt.value > priv)
              return setNote("Sample: that's more than your private balance. On-chain, the send would go through but move 0.");
            setPriv(priv - amt.value);
            setNote(`Sample: sent ${fromBaseUnits(amt.value)} privately. The explorer would show the two wallets and no amount.`);
          }}
        >
          Send privately
        </button>
        <Note>{note}</Note>
      </aside>
    </div>
  );
}

function SampleVault({
  priv,
  setPriv,
  vault,
  setVault,
  shown,
  setShown,
  intro,
  def,
  lockedTill = 0,
}: S & { intro: string; def: string; lockedTill?: number }) {
  const [mode, setMode] = useState<"in" | "out">("in");
  const [amount, setAmount] = useState(def);
  const [outAmount, setOutAmount] = useState("100");
  const [note, setNote] = useState<string | null>(null);
  const amt = parseUsdcAmount(amount);
  const outAmt = parseUsdcAmount(outAmount);
  return (
    <section className="card fcard">
      <h3 className="ct">
        <span className="n">1</span>Your vault
      </h3>
      <p className="hint">{intro}</p>
      <div className="vrow">
        <span className="lbl">In the vault</span>
        <span className="vnum">{shown ? `${fromBaseUnits(vault)} cUSDC` : "••••••"}</span>
        {!shown && (
          <button type="button" className="txt" onClick={() => setShown(true)}>
            <I n="eye" />
            Reveal
          </button>
        )}
      </div>
      {lockedTill > 0 && (
        <p className="st">
          Locked by your proof of funds until {new Date(lockedTill).toLocaleString()}. You can add money, but not take it
          out or pay from it until then.
        </p>
      )}
      <Choice
        label="Vault action"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setNote(null);
        }}
        options={[
          { v: "in", label: "Move in" },
          { v: "out", label: "Take out" },
        ]}
      />
      {mode === "in" ? (
        <>
          <AmountField id="s-fund" label="Move in from your private balance" value={amount} onChange={setAmount} token="cUSDC">
            <Err check={amt} />
          </AmountField>
          <button
            className="btn"
            disabled={!amt.ok}
            onClick={() => {
              if (!amt.ok) return;
              if (amt.value > priv) return setNote("Sample: that's more than your private balance. On-chain, the token would move 0.");
              setPriv(priv - amt.value);
              setVault(vault + amt.value);
              setNote(`Sample: moved ${fromBaseUnits(amt.value)} into the vault.`);
            }}
          >
            Move into vault
          </button>
        </>
      ) : (
        <>
          <AmountField id="s-out" label="Take out to your private balance" value={outAmount} onChange={setOutAmount} token="cUSDC">
            <Err check={outAmt} />
          </AmountField>
          <button
            className="btn"
            disabled={!outAmt.ok || lockedTill > 0}
            onClick={() => {
              if (!outAmt.ok || lockedTill > 0) return;
              if (outAmt.value > vault) return setNote("Sample: that's more than the vault holds. On-chain, nothing would move.");
              setVault(vault - outAmt.value);
              setPriv(priv + outAmt.value);
              setNote(`Sample: took ${fromBaseUnits(outAmt.value)} back to your private balance.`);
            }}
          >
            Take out of vault
          </button>
        </>
      )}
      <Note>{note}</Note>
    </section>
  );
}

function SamplePayroll(s: S) {
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [period, setPeriod] = useState(() => new Date().toLocaleString("en-US", { month: "long", year: "numeric" }));
  const [paidRuns, setPaidRuns] = useState<Set<string>>(() => new Set());
  const [note, setNote] = useState<string | null>(null);
  const parsed = useMemo(() => parsePayrollCsv(csv), [csv]);
  const total = parsed.lines.reduce((t, l) => t + toBaseUnits(l.amount), 0n);
  const n = parsed.lines.length;
  // Same rule as Live: one payment per list and pay period.
  const runKey = `${period.trim().replace(/\s+/g, " ").toLowerCase()}|${parsed.lines.map((l) => `${l.address.toLowerCase()}:${toBaseUnits(l.amount)}`).join(",")}`;
  const paid = paidRuns.has(runKey);
  return (
    <div className="two">
      <div className="stack">
        <SampleVault {...s} def="3000" intro="Payroll is paid from your vault. Fill it once, then pay the whole team from it." />
        <section className="card fcard">
          <h3 className="ct">
            <span className="n">2</span>Your team
          </h3>
          <div className="f">
            <label className="lbl" htmlFor="s-csv">
              Paste a list: wallet, amount, name
            </label>
            <textarea id="s-csv" rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} spellCheck={false} />
            <p className="hint">One person per line, up to 20. The list stays in this browser.</p>
            {parsed.errors.map((e) => (
              <p key={e} className="err">
                {e}
              </p>
            ))}
          </div>
          {n > 0 && parsed.errors.length === 0 && (
            <div className="list team">
              {parsed.lines.map((l, i) => (
                <div className="it" key={`${l.address}-${i}`}>
                  <span className="av">{initials(l.label || "#")}</span>
                  <div>
                    <b>{l.label || `Person ${i + 1}`}</b>
                    <small className="mono">{short(l.address)}</small>
                  </div>
                  <span className="amt">{fromBaseUnits(toBaseUnits(l.amount))}</span>
                  <span className={`stt${paid ? " done" : ""}`}>{paid ? "Paid" : "Ready"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <aside className="card sum">
        <h3>This run</h3>
        <div className="num sm">
          {parsed.errors.length === 0 ? fromBaseUnits(total) : "—"}
          <small>cUSDC</small>
        </div>
        <div className="pv">
          <div>
            <span>Comes out of</span>
            <span>Your vault</span>
          </div>
          <div>
            <span>The public sees</span>
            <span>{n} payments, no amounts</span>
          </div>
          <div>
            <span>Each person sees</span>
            <span>Only their own pay</span>
          </div>
        </div>
        <div className="f">
          <label className="lbl" htmlFor="s-period">
            Pay period
          </label>
          <input id="s-period" value={period} onChange={(e) => setPeriod(e.target.value)} autoComplete="off" />
          <p className="hint">This list is paid once per period. To pay it again, change the period.</p>
        </div>
        {paid ? (
          <p className="st">Already paid: this list for {period.trim()}. Nobody is paid twice.</p>
        ) : (
          <p className="st">If the vault can't cover someone, they get 0, never part.</p>
        )}
        <button
          className="btn primary"
          disabled={parsed.errors.length > 0 || n === 0 || period.trim() === "" || paid}
          onClick={() => {
            if (total > s.vault) {
              setNote(`Sample: the vault holds ${fromBaseUnits(s.vault)}, less than ${fromBaseUnits(total)}. Move money in first (step 1). On-chain, uncovered people would get 0.`);
              return;
            }
            s.setVault(s.vault - total);
            setPaidRuns(new Set(paidRuns).add(runKey));
            setNote(`Sample: paid ${n} people. Each can open only their own amount.`);
          }}
        >
          Pay {n} {n === 1 ? "person" : "people"}
        </button>
        <Note>{note}</Note>
      </aside>
    </div>
  );
}

const OTHER_WALLET = "0x9a40c1e7d2b35f6a8c0e1d2b3a4f5e6d7c8b9a01";

type ClaimTry = { who: string; at: string; result: string; ok: boolean };

function SampleClaims({ priv, setPriv }: S) {
  const [amount, setAmount] = useState("75");
  const [who, setWho] = useState<"anyone" | "one">("anyone");
  const [days, setDays] = useState("7");
  // One sample link at a time. "open" = waiting, "claimed" / "refunded" = settled.
  const [link, setLink] = useState<{ amount: bigint; boundTo: string | null; days: string; state: "open" | "claimed" | "refunded" } | null>(null);
  const [expired, setExpired] = useState(false);
  const [claimer, setClaimer] = useState<"recipient" | "other">("recipient");
  const [received, setReceived] = useState(0n);
  const [log, setLog] = useState<ClaimTry[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const amt = parseUsdcAmount(amount);
  const url = `${window.location.origin}${window.location.pathname}#/claim?sample=1`;
  const claimerAddr = claimer === "recipient" ? RECIPIENT : OTHER_WALLET;
  const add = (t: ClaimTry) => setLog((l) => [t, ...l]);

  // Same order of checks as KalyptraVault.claim and refundClaim.
  function tryClaim() {
    if (!link) return;
    let result = "";
    if (link.state !== "open") result = "Refused: ClaimAlreadySettled. A link pays out once.";
    else if (expired) result = "Refused: ClaimExpired. Only the sender can take it back now.";
    else if (link.boundTo && link.boundTo !== claimerAddr) result = "Refused: ClaimBoundToOther. This link is for one wallet only.";
    if (result) return add({ who: short(claimerAddr), at: "Claim", result, ok: false });
    setLink({ ...link, state: "claimed" });
    setReceived(received + link.amount);
    add({ who: short(claimerAddr), at: "Claim", result: `Paid ${fromBaseUnits(link.amount)} cUSDC into their private balance. The explorer shows no amount.`, ok: true });
  }

  function tryRefund() {
    if (!link) return;
    let result = "";
    if (link.state !== "open") result = "Refused: ClaimAlreadySettled. Nothing left to take back.";
    else if (!expired) result = "Refused: ClaimNotExpired. The sender has to wait until the link expires.";
    if (result) return add({ who: "You (sender)", at: "Take back", result, ok: false });
    setLink({ ...link, state: "refunded" });
    setPriv(priv + link.amount);
    add({ who: "You (sender)", at: "Take back", result: `${fromBaseUnits(link.amount)} cUSDC back in your private balance.`, ok: true });
  }

  return (
    <div className="stack">
      <div className="two">
        <section className="card fcard">
          <h3 className="ct">
            <span className="n">1</span>You send
          </h3>
          <AmountField id="s-claim" label="Amount" value={amount} onChange={setAmount} token="cUSDC">
            <p className="hint">Comes from your private balance.</p>
            <Err check={amt} />
          </AmountField>
          <div className="f">
            <span className="lbl">Who can claim it</span>
            <Choice
              label="Who can claim it"
              value={who}
              onChange={setWho}
              options={[
                { v: "anyone", label: "Anyone with the link" },
                { v: "one", label: `Only ${short(RECIPIENT)}` },
              ]}
            />
          </div>
          <div className="f">
            <span className="lbl">Expires after</span>
            <Choice
              label="Expires after"
              value={days}
              onChange={setDays}
              options={[
                { v: "1", label: "1 day" },
                { v: "7", label: "7 days" },
                { v: "30", label: "30 days" },
              ]}
            />
          </div>
          <button
            className="btn primary"
            disabled={!amt.ok || link?.state === "open"}
            onClick={() => {
              if (!amt.ok) return;
              if (amt.value > priv) return setNote("Sample: that's more than your private balance. On-chain, the link would hold 0.");
              setPriv(priv - amt.value);
              setLink({ amount: amt.value, boundTo: who === "one" ? RECIPIENT : null, days, state: "open" });
              setExpired(false);
              setLog([]);
              setNote(`Sample: ${fromBaseUnits(amt.value)} is waiting behind a link for ${days} ${days === "1" ? "day" : "days"}.`);
            }}
          >
            Create link
          </button>
          {link?.state === "open" && <p className="hint">One sample link at a time. Settle this one to make another.</p>}
          <Note>{note}</Note>
          {link && (
            <div className="linkbox">
              <span className="lbl">Sample link (not real)</span>
              <input readOnly value={url} aria-label="Sample claim link" onFocus={(e) => e.target.select()} />
              <p className="hint">In Live mode the link carries a secret and a one-time key. Anyone with it can claim. Treat it like cash.</p>
            </div>
          )}
        </section>
        <section className="card fcard" aria-label="Recipient">
          <h3 className="ct">
            <span className="n">2</span>They claim
          </h3>
          {!link ? (
            <p className="hint">Create a link first. Then try it here as the person you sent it to.</p>
          ) : (
            <>
              <div className="pv">
                <div>
                  <span>Link</span>
                  <span>{link.state === "open" ? (expired ? "Expired, not claimed" : "Waiting") : link.state === "claimed" ? "Claimed" : "Taken back"}</span>
                </div>
                <div>
                  <span>Can claim</span>
                  <span>{link.boundTo ? short(link.boundTo) : "Anyone with the link"}</span>
                </div>
                <div>
                  <span>The explorer shows</span>
                  <span>A link exists, not the amount</span>
                </div>
              </div>
              <div className="vrow">
                <span className="lbl">Recipient received · only they see it</span>
                <span className="vnum">{fromBaseUnits(received)} cUSDC</span>
              </div>
              <div className="f">
                <span className="lbl">Claim with</span>
                <Choice
                  label="Claim with"
                  value={claimer}
                  onChange={setClaimer}
                  options={[
                    { v: "recipient", label: `${short(RECIPIENT)} (recipient)` },
                    { v: "other", label: `${short(OTHER_WALLET)} (someone else)` },
                  ]}
                />
              </div>
              <label className="chk">
                <input type="checkbox" checked={expired} onChange={(e) => setExpired(e.target.checked)} /> Skip ahead past the expiry
              </label>
              <div className="btnrow">
                <button className="btn primary" onClick={tryClaim}>
                  Claim
                </button>
                <button className="btn" onClick={tryRefund}>
                  Take it back (sender)
                </button>
              </div>
            </>
          )}
        </section>
      </div>
      {log.length > 0 && (
        <section className="card fcard" aria-label="What the vault did">
          <h3 className="ct">What the vault did</h3>
          <table className="ptable">
            <thead>
              <tr>
                <th>Who</th>
                <th>Tried</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {log.map((t, i) => (
                <tr key={log.length - i}>
                  <td>{t.who}</td>
                  <td>{t.at}</td>
                  <td className={t.ok ? "yes" : "no"}>{t.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint" style={{ marginTop: 12 }}>The error names are the ones the real contract uses. Try claiming twice, from the other wallet, or after expiry.</p>
        </section>
      )}
    </div>
  );
}

type SampleProof = { id: number; threshold: bigint; until: number; answer: boolean | null; vaultAt: bigint };

function SampleProve(s: S) {
  const [threshold, setThreshold] = useState("1000");
  const [lock, setLock] = useState("24");
  const [proofs, setProofs] = useState<SampleProof[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const amt = parseUsdcAmount(threshold);
  const current = proofs[0];
  const lockedTill = proofs.reduce((m, p) => Math.max(m, p.until), 0);
  const locked = lockedTill > Date.now();
  return (
    <div className="two">
      <div className="stack">
        <SampleVault
          {...s}
          def="1500"
          lockedTill={locked ? lockedTill : 0}
          intro="The proof checks your vault balance. Put in at least the amount you want to prove."
        />
        <section className="card fcard">
          <h3 className="ct">
            <span className="n">2</span>Make the proof
          </h3>
          <AmountField id="s-th" label="At least this much" value={threshold} onChange={setThreshold} token="cUSDC">
            <p className="hint">This number is public. Your balance is not.</p>
            <Err check={amt} />
          </AmountField>
          <div className="f">
            <span className="lbl">Lock my vault money for</span>
            <Choice
              label="Lock my vault money for"
              value={lock}
              onChange={setLock}
              options={[
                { v: "24", label: "1 day" },
                { v: "72", label: "3 days" },
                { v: "168", label: "7 days" },
              ]}
            />
            <p className="hint">Your vault money can't move until then, so the answer stays true.</p>
          </div>
        </section>
        {proofs.length > 0 && (
          <section className="card fcard" aria-label="Sample proofs">
            <h3 className="ct">Your sample proofs</h3>
            <table className="ptable">
              <thead>
                <tr>
                  <th>Proof</th>
                  <th>At least</th>
                  <th>Locked until</th>
                  <th>Public answer</th>
                </tr>
              </thead>
              <tbody>
                {proofs.map((p) => (
                  <tr key={p.id}>
                    <td>#{p.id}</td>
                    <td>{fromBaseUnits(p.threshold)} cUSDC</td>
                    <td>{new Date(p.until).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td>{p.answer === null ? "Encrypted, not revealed" : p.answer ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
      <aside className="card sum">
        <h3>What they'll see</h3>
        <div className="res">
          <span className="lbl">
            Holds at least {current ? fromBaseUnits(current.threshold) : amt.ok ? fromBaseUnits(amt.value) : "—"} cUSDC?
          </span>
          <span className={`serif${current && current.answer !== null ? (current.answer ? " yes" : " no") : ""}`}>
            {current ? (current.answer === null ? "Not revealed" : current.answer ? "Yes" : "No") : "—"}
          </span>
          <span className="hint">
            {current
              ? `Sample proof #${current.id} · locked until ${new Date(current.until).toLocaleString()}`
              : "Create the proof, then reveal the answer."}
          </span>
        </div>
        <div className="vrow">
          <span className="lbl">Your vault · only you see it</span>
          <span className="vnum">{s.shown ? `${fromBaseUnits(s.vault)} cUSDC` : "••••••"}</span>
          {!s.shown && (
            <button type="button" className="txt" onClick={() => s.setShown(true)}>
              <I n="eye" />
              Reveal
            </button>
          )}
        </div>
        <p className="hint">Anyone else sees the amount above and one yes/no.</p>
        {current && current.answer === null ? (
          <button
            className="btn primary"
            onClick={() => {
              const answer = current.vaultAt >= current.threshold;
              setProofs(proofs.map((p) => (p.id === current.id ? { ...p, answer } : p)));
              setNote(
                answer
                  ? `Sample: the answer is yes. Your balance stayed hidden. Share proof #${current.id}.`
                  : `Sample: the answer is no. The vault held ${fromBaseUnits(current.vaultAt)}, which is less than ${fromBaseUnits(current.threshold)}. Move in at least ${fromBaseUnits(current.threshold - current.vaultAt)} more, then make a new proof.`,
              );
            }}
          >
            Reveal the answer
          </button>
        ) : (
          <button
            className="btn primary"
            disabled={!amt.ok}
            onClick={() => {
              if (!amt.ok) return;
              const id = (proofs[0]?.id ?? 0) + 1;
              const until = Date.now() + Number(lock) * 3600_000;
              setProofs([{ id, threshold: amt.value, until, answer: null, vaultAt: s.vault }, ...proofs]);
              setNote(`Sample: proof #${id} created and your vault money is locked. The answer is still encrypted. Now reveal it.`);
            }}
          >
            Create proof
          </button>
        )}
        <Note>{note}</Note>
        <More>In Live mode the check runs on encrypted data and only one yes/no is ever made public.</More>
      </aside>
    </div>
  );
}
