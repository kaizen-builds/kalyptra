// Wallet routes when no injected browser wallet is present.
// Reown (WalletConnect) QR shows only when VITE_REOWN_PROJECT_ID is set;
// without it the app says so instead of offering a dead button.
// On a phone the honest route is to open this same page inside a wallet's
// own browser, which injects the wallet the way a desktop extension does.
import { useState } from "react";
import { useConnect } from "wagmi";
import { reownQr } from "../lib/config";

export const WALLETS = [
  { name: "MetaMask", href: "https://metamask.io/download/" },
  { name: "Rabby", href: "https://rabby.io/" },
  { name: "Trust Wallet", href: "https://trustwallet.com/download" },
] as const;

/** This page without sample mode or a preview share token, for a wallet's browser. */
export function liveUrl(loc: { origin: string; pathname: string; search: string; hash: string }): string {
  const params = new URLSearchParams(loc.search);
  params.delete("sample");
  params.delete("_vercel_share");
  const q = params.toString();
  return `${loc.origin}${loc.pathname}${q ? `?${q}` : ""}${loc.hash}`;
}

/** Links that open a page inside a wallet app's own browser. */
export function walletBrowserLinks(url: string): { name: string; href: string }[] {
  const noScheme = url.replace(/^https?:\/\//, "");
  return [
    { name: "MetaMask", href: `https://metamask.app.link/dapp/${noScheme}` },
    // coin_id 20000714 is BNB Smart Chain in Trust Wallet.
    { name: "Trust Wallet", href: `https://link.trustwallet.com/open_url?coin_id=20000714&url=${encodeURIComponent(url)}` },
  ];
}

function isPhone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.matchMedia?.("(pointer: coarse)").matches === true;
}

export function WalletHelp({ compact }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? "" : liveUrl(window.location);
  const phone = isPhone();
  const qr = reownQr();
  const { connect, isPending } = useConnect();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="wallet-help" data-testid="wallet-help">
      {qr && (
        <button type="button" className="btn primary sm" disabled={isPending} onClick={() => connect({ connector: qr })}>
          {phone ? "Connect a wallet app (Reown)" : "Scan a QR with your phone wallet"}
        </button>
      )}
      {phone ? (
        <>
          <p className="hint">No wallet in this browser. Open Lattice inside your wallet app instead:</p>
          <ul className="wallet-links">
            {walletBrowserLinks(url).map((w) => (
              <li key={w.name}>
                <a href={w.href} rel="noreferrer">
                  Open in {w.name}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="hint">No browser wallet found in this browser. Install one, then reload this page:</p>
          <ul className="wallet-links">
            {WALLETS.map((w) => (
              <li key={w.name}>
                <a href={w.href} target="_blank" rel="noreferrer">
                  Install {w.name}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {!compact && (
        <>
          <p className="hint">
            {phone
              ? "Another wallet app? Copy this link and paste it into that wallet's own browser."
              : "On a phone, open this link inside your wallet app's browser."}{" "}
            <button type="button" className="lnk" onClick={() => void copy()}>
              {copied ? "Link copied" : "Copy link"}
            </button>
          </p>
          <p className="hint">
            {qr
              ? "The QR connects through Reown (formerly WalletConnect). "
              : "WalletConnect QR is not enabled in this build, so there is no QR code to scan. "}
            You need BNB Chain testnet and test BNB for gas before you shield or deposit.
          </p>
        </>
      )}
    </div>
  );
}
