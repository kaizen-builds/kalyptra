// One way to connect, used by the top bar and every panel: the browser's own
// wallet when there is one, otherwise a QR for a phone wallet.
import { useState } from "react";
import { useConnect, type Connector } from "wagmi";

import { hasInjected, preferredConnector, reownQr } from "../lib/config";
import { describeError } from "../lib/tx";
import { isPhone } from "./WalletHelp";

const QR_WAIT = 20_000;

export function useConnectWallet() {
  const { connect, isPending } = useConnect();
  const [problem, setProblem] = useState<string | null>(null);
  const start = (phone = false) => {
    setProblem(null);
    const connector = ((phone && reownQr()) || preferredConnector()) as Connector;
    const isQr = connector.id === "walletConnect";
    // The QR needs a pairing link from the relay. If none arrives, say so
    // instead of leaving a blank box and "Connecting…".
    let gotUri = false;
    let timedOut = false;
    const onMessage = ({ type }: { type: string }) => {
      if (type === "display_uri") gotUri = true;
    };
    if (isQr) connector.emitter.on("message", onMessage);
    const timer = isQr
      ? window.setTimeout(() => {
          if (gotUri) return;
          timedOut = true;
          setProblem(
            isPhone()
              ? "Your wallet app could not be reached in 20 seconds. An ad blocker or your network may be blocking it. Open Lattice inside your wallet app instead, with the links below."
              : "No QR code arrived within 20 seconds. An ad blocker or your network may be blocking it. You can open this page inside your wallet app's browser instead.",
          );
          // Close the QR window so the button leaves "Connecting…".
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
        }, QR_WAIT)
      : 0;
    const done = () => {
      window.clearTimeout(timer);
      if (isQr) connector.emitter.off("message", onMessage);
    };
    connect(
      { connector },
      {
        onError: (e) => { done(); if (!timedOut) setProblem(describeError(e)); },
        onSuccess: done,
      },
    );
  };
  return { start, isPending, problem, clear: () => setProblem(null), canPhone: hasInjected() && !!reownQr() };
}
