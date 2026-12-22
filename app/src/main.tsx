import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ZamaProvider } from "@zama-fhe/react-sdk";

import App from "./App";
import { wagmiConfig, zamaConfig } from "./lib/config";
import { canonicalUrl } from "./lib/route";
import "./styles.css";

// /app/vault/hestia and other typed paths become the hash the app routes on.
const fixed = import.meta.env.PROD ? canonicalUrl(window.location) : null;
if (fixed) window.history.replaceState(null, "", fixed);

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ZamaProvider config={zamaConfig}>
          <App />
        </ZamaProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);
