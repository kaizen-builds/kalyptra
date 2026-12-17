import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The Zama web() relayer runs encryption in a Web Worker (WASM). If you add
// a Content-Security-Policy when hosting, it needs:
//   worker-src 'self' blob:; connect-src https://relayer.testnet.zama.org
export default defineConfig({
  plugins: [react()],
});
