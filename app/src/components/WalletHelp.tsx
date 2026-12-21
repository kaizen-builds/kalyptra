// Named wallet routes when no injected browser wallet is present.
// WalletConnect QR is not enabled in this build: it needs a WalletConnect
// project id, so the app says so instead of offering a dead button.
export const WALLETS = [
  { name: "MetaMask", href: "https://metamask.io/download/" },
  { name: "Rabby", href: "https://rabby.io/" },
  { name: "Trust Wallet", href: "https://trustwallet.com/download" },
] as const;

export function WalletHelp({ compact }: { compact?: boolean }) {
  return (
    <div className="wallet-help" data-testid="wallet-help">
      <p className="hint">
        No browser wallet found in this browser. Install one, then reload this page:
      </p>
      <ul className="wallet-links">
        {WALLETS.map((w) => (
          <li key={w.name}>
            <a href={w.href} target="_blank" rel="noreferrer">
              Install {w.name}
            </a>
          </li>
        ))}
      </ul>
      {!compact && (
        <p className="hint">
          On a phone, open this page inside your wallet app's browser. WalletConnect QR is not enabled in this
          build, so there is no QR code to scan here. After installing, add BNB Chain testnet and get test BNB
          for gas before you shield or deposit.
        </p>
      )}
    </div>
  );
}
