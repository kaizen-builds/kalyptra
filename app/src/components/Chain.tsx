// Small pieces every live screen uses: explorer links, one running action at a
// time with its status, the connect box, and an amount that hides itself.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSwitchChain } from "wagmi";

import { CHAIN, EXPLORER, hasInjected } from "../lib/config";
import { describeError } from "../lib/tx";
import { useConnectWallet } from "./Connect";
import { WalletHelp } from "./WalletHelp";

export const HIDDEN = "••••••";
export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function TxLink({ hash, label = "View on BscScan" }: { hash: string; label?: string }) {
  return <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">{label}</a>;
}
export function AddrLink({ address, label }: { address: string; label?: string }) {
  return <a href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer">{label ?? shortAddr(address)}</a>;
}

export function useAction() {
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(label: string, fn: (say: (label: string) => void) => Promise<ReactNode>) {
    setPending(label);
    setError(null);
    setNote(null);
    try {
      setNote(await fn(setPending));
    } catch (e) {
      setError(describeError(e));
    } finally {
      setPending(null);
    }
  }
  return { pending, note, error, run };
}
export function ActionStatus({ a }: { a: ReturnType<typeof useAction> }) {
  return (
    <>
      {a.pending && <p className="status" role="status"><span className="spin" aria-hidden="true" />{a.pending}</p>}
      {a.note && <p className="status ok" role="status">{a.note}</p>}
      {a.error && <p className="status err" role="alert">{a.error}</p>}
    </>
  );
}

/** Amounts stay hidden until asked for, and hide themselves again after 30 seconds. */
export function useReveal(onHide?: () => void): [boolean, (v: boolean) => void] {
  const [shown, setShown] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const set = (v: boolean) => {
    window.clearTimeout(timer.current);
    setShown(v);
    if (v) timer.current = window.setTimeout(() => { setShown(false); onHide?.(); }, 30_000);
    else onHide?.();
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [shown, set];
}

export function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

const STEPS: [string, string][] = [
  ["Connect.", "Your wallet joins BNB testnet. Nothing is signed yet."],
  ["Get private test money.", "Free. This step is public. After it, your amount is encrypted."],
  ["Deposit.", "Deposits go to Venus together, as one total. You get a private share that earns."],
];

export function ConnectBox({ steps = STEPS }: { steps?: [string, string][] }) {
  const w = useConnectWallet();
  return (
    <div className="connect" data-testid="connect">
      <ol className="steps-next">
        {steps.map(([t, d]) => <li key={t}><b>{t}</b> {d}</li>)}
      </ol>
      <button type="button" className="btn primary" disabled={w.isPending} onClick={() => w.start()}>
        {w.isPending ? "Connecting…" : "Connect wallet"}
      </button>
      {w.canPhone && (
        <button type="button" className="btn" disabled={w.isPending} onClick={() => w.start(true)}>Use a wallet on my phone</button>
      )}
      {w.problem && <p className="status err" role="alert">{w.problem}</p>}
      <p className="hint">
        Test money only. You need a little test BNB for fees, from the{" "}
        <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">BNB testnet faucet</a>.
      </p>
      {!hasInjected() && <WalletHelp compact={!w.problem} />}
    </div>
  );
}

export function WrongNetwork() {
  const { switchChain, error } = useSwitchChain();
  return (
    <>
      <p className="st warn">Your wallet is on another network. Lattice runs on BNB Chain testnet.</p>
      <button type="button" className="btn primary" onClick={() => switchChain({ chainId: CHAIN.id })}>Switch to BNB Chain testnet</button>
      {error && <p className="status err" role="alert">{describeError(error)}</p>}
    </>
  );
}

/** Counts down to the moment a revealed amount hides itself. */
export function SealsIn({ seconds = 30 }: { seconds?: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const end = Date.now() + seconds * 1000;
    const t = window.setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 500);
    return () => window.clearInterval(t);
  }, [seconds]);
  return <small className="seals" data-testid="seals">Hides again in {left} s</small>;
}

/** Small groups hide less. Said before anyone deposits, not after. */
export function SmallGroup({ joiners }: { joiners: number | undefined }) {
  if (joiners === undefined || joiners > 1) return null;
  return (
    <p className="st warn" data-testid="small-group">
      <span><b>Small group.</b> {joiners === 0
        ? "Nobody else is in yet. Alone for 10 minutes, it can go anyway, and then your amount is public."
        : "One other wallet is in. With only two, each can work out the other's amount."}</span>
    </p>
  );
}
