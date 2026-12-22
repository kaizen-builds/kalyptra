import { createConfig as createWagmiConfig, fallback, http } from "wagmi";
import { injected } from "wagmi/connectors/injected";
import { walletConnect } from "wagmi/connectors/walletConnect";
import { bscTestnet } from "wagmi/chains";
import { createConfig as createZamaConfig } from "@zama-fhe/react-sdk/wagmi";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { web } from "@zama-fhe/sdk/web";

// BNB Smart Chain testnet (97), the only network Lattice targets.
// Zama Protocol went live here 15 Dec 2026; BSC mainnet is planned Q1 2027.
export const CHAIN = bscTestnet;
export const EXPLORER = "https://testnet.bscscan.com";

// Reown (formerly WalletConnect) QR connect. The project id is public and
// ships in the bundle; without one the app offers browser wallets and the
// "Open in wallet app" links only. Set VITE_REOWN_PROJECT_ID (app/.env.production)
// and allow the site's domains in the Reown dashboard.
const reownEnv = (import.meta.env.VITE_REOWN_PROJECT_ID as string | undefined)?.trim();
export const REOWN_PROJECT_ID: string | null = reownEnv && /^[0-9a-f]{32}$/i.test(reownEnv) ? reownEnv : null;

export const reownConnector = REOWN_PROJECT_ID
  ? walletConnect({
      projectId: REOWN_PROJECT_ID,
      showQrModal: true,
      qrModalOptions: {
        themeMode: "light",
        themeVariables: { "--wcm-accent-color": "#059669", "--wcm-font-family": "Manrope, system-ui, sans-serif", "--wcm-z-index": "100" },
      },
      metadata: {
        name: "Lattice",
        description: "A private vault on Venus, encrypted with Zama FHE. BNB Chain testnet.",
        url: typeof window === "undefined" ? "https://github.com/kaizen-builds/lattice" : window.location.origin,
        icons: typeof window === "undefined" ? [] : [`${window.location.origin}/img/icon-512.png`],
      },
    })
  : null;

export const wagmiConfig = createWagmiConfig({
  chains: [CHAIN],
  connectors: reownConnector ? [injected(), reownConnector] : [injected()],
  // Reads go to the same BNB Chain RPC Zama's SDK uses for chain 97, then
  // viem's default (data-seed-prebsc-1-s1:8545), which stopped answering
  // on 18 Dec 2026 and left balances and vault reads empty.
  transports: { [CHAIN.id]: fallback([http(fheBscTestnet.network), http()]) },
});

// The bscTestnet preset carries the Zama protocol addresses and the shared
// testnet relayer (https://relayer.testnet.zama.org, no API key needed).
export const zamaConfig = createZamaConfig({
  chains: [fheBscTestnet],
  wagmiConfig,
  relayers: { [fheBscTestnet.id]: web() },
});

/** The Reown QR connector set up in wagmiConfig, or null when no project id is set. */
export function reownQr() {
  return wagmiConfig.connectors.find((c) => c.id === "walletConnect") ?? null;
}

/** True when this browser has a wallet of its own. */
export const hasInjected = () =>
  typeof window !== "undefined" && Boolean((window as { ethereum?: unknown }).ethereum);

/** A browser wallet when the page has one, otherwise Reown's QR when it is on. */
export function preferredConnector() {
  return hasInjected() ? injected() : (reownQr() ?? injected());
}

/** Opens Reown's relay connection ahead of a click, so the QR appears in a second rather than after a blank box. */
export function warmReown() {
  const c = reownQr();
  if (!c || typeof window === "undefined" || "ethereum" in window) return;
  void c.getProvider().catch(() => undefined);
}
