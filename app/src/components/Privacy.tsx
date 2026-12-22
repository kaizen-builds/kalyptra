// The choice Zama gives a depositor, on every vault and in the portfolio:
// what is sealed, what is public, and who may open the seal.
import type { ReactNode } from "react";

export const STEPS = ["Choose a vault", "Deposit, sealed", "Earn", "Choose who sees it", "Exit"];

/** The whole product in one line. */
export function Steps() {
  return (
    <ol className="five" aria-label="How Lattice works">
      {STEPS.map((s) => <li key={s}>{s}</li>)}
    </ol>
  );
}

/** Shown on each vault, before anyone deposits. */
export function StaysPrivate({ auditor, batched }: { auditor?: ReactNode; batched?: boolean }) {
  return (
    <section className="card priv" aria-label="What stays private" data-testid="private">
      <h2>What stays private</h2>
      <div className="priv-2">
        <div className="sealed">
          <b>Sealed by Zama FHE</b>
          <ul>
            <li>How much you deposit</li>
            <li>What your position is worth</li>
            <li>{batched ? "What you withdraw" : "Your interest and your payout"}</li>
          </ul>
        </div>
        <div>
          <b>Public on BNB Chain</b>
          <ul>
            <li>Your wallet, this vault and the time</li>
            <li>What you turn into its private form first</li>
            {batched && <li>Each batch's total and how many joined</li>}
          </ul>
        </div>
      </div>
      <dl className="drows">
        <div><dt>You</dt><dd>Can always read it</dd></div>
        <div><dt>Vault auditor</dt><dd>{auditor ? <>{auditor}. Permanent, can't move funds</> : "None"}</dd></div>
        <div><dt>Someone you choose</dt><dd>{batched ? "Not in this vault yet" : "Off until you share it. You can take it back"}</dd></div>
        <div><dt>Everyone else</dt><dd>Never</dd></div>
      </dl>
    </section>
  );
}

/** The sample's version of sharing read access. Live uses Zama's ACL (LiveGate.tsx). */
export function WhoSees({ until, onShare, onRevoke }: { until: string | null; onShare: () => void; onRevoke: () => void }) {
  return (
    <section className="card priv" aria-label="Who can see your amounts" data-testid="who-sees">
      <h2>Who can see your amounts?</h2>
      <dl className="drows">
        <div><dt>You</dt><dd>When you press Reveal. It seals again after 30 seconds</dd></div>
        <div><dt>The vault's auditor</dt><dd>Always, in Hestia and Ploutos. Aphrodite has none</dd></div>
        <div>
          <dt>Someone you choose</dt>
          <dd>
            <span data-testid="share-state">{until ? `Can read until ${until}` : "Nobody"}</span>{" "}
            <button type="button" className="btn sm" onClick={until ? onRevoke : onShare}>{until ? "Take it back" : "Share for 1 day"}</button>
          </dd>
        </div>
        <div><dt>Everyone else</dt><dd>Never. They see your wallet, the vault and the time</dd></div>
      </dl>
      <p className="hint">Sharing covers Hestia and Ploutos. It lets someone read, never move funds.</p>
    </section>
  );
}
