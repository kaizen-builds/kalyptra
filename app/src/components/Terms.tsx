// The material terms of a vault, shown in Simple and Pro alike, and the two
// kinds of read access, named the same way everywhere:
//   vault auditor: named by the vault on chain, shown before you deposit,
//                  permanent for positions in that vault.
//   shared access: an auditor you pick, from Portfolio. It expires, and you
//                  can revoke it sooner.
import type { ReactNode } from "react";

import { EXPLORER } from "../lib/config";
import { fmt, lockLabel, pct, type VaultTerms } from "../lib/vaults";

const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function AuditorName({ v, full }: { v: VaultTerms; full?: boolean }) {
  if (!v.auditor) return <>None</>;
  return (
    <>
      {v.auditor.label}{" "}
      <a
        href={`${EXPLORER}/address/${v.auditor.address}`}
        target="_blank"
        rel="noreferrer"
        className={full ? "addr-full" : undefined}
        data-testid={full ? "auditor-address-full" : undefined}
      >
        {full ? v.auditor.address : shortAddr(v.auditor.address)}
      </a>
    </>
  );
}

/** Who can read a position in this vault, in one line. */
export function readersText(v: VaultTerms): string {
  return v.auditor
    ? `You, the vault auditor (${v.auditor.label}, permanent), and anyone you share access with until it ends`
    : "You, and anyone you share access with until it ends";
}

export function MaterialTerms({ v, extra }: { v: VaultTerms; extra?: ReactNode }) {
  return (
    <dl className="kv terms" data-testid="material-terms">
      <dt>Simulated APY</dt>
      <dd>{pct(v.apyBps)}, fixed in the vault's on-chain terms. Nothing is invested.</dd>
      <dt>Lock</dt>
      <dd>{lockLabel(v.lockSeconds)} from your last deposit. Every deposit restarts it.</dd>
      <dt>Entry fee</dt>
      <dd>{v.entryFeeBps ? `${pct(v.entryFeeBps)} of what you deposit` : "None"}</dd>
      <dt>Exit fee</dt>
      <dd>{v.exitFeeBps ? `${pct(v.exitFeeBps)} of what you take out, yield included` : "None"}</dd>
      <dt>Minimum</dt>
      <dd>{fmt(v.minTicket)} cUSDC. Under it, the whole amount comes straight back.</dd>
      <dt>Who may enter</dt>
      <dd>{v.gated ? "Approved wallets only. The curator keeps the list." : "Open to all"}</dd>
      <dt>Vault auditor</dt>
      <dd>
        <AuditorName v={v} full />
        {v.auditor
          ? ". Can read your position in this vault for as long as it exists. Set by the vault, so it can't be revoked."
          : ". Nobody is named."}
      </dd>
      <dt>Shared access</dt>
      <dd>Optional. You can give an auditor you pick read access that expires, and revoke it sooner. In Portfolio.</dd>
      <dt>Exit</dt>
      <dd>Whole position after the lock. Never blocked, even if deposits are paused.</dd>
      {extra}
    </dl>
  );
}

/** One line of the terms that matter, under the amount. */
export function TermsLine({ v }: { v: VaultTerms }) {
  return (
    <p className="hint termsline">
      Lock {lockLabel(v.lockSeconds)} · Entry fee {v.entryFeeBps ? pct(v.entryFeeBps) : "none"} · Exit fee {v.exitFeeBps ? pct(v.exitFeeBps) : "none"} · Min {fmt(v.minTicket)} cUSDC ·
      Vault auditor: <AuditorName v={v} />
    </p>
  );
}
