import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The Zama web() relayer runs encryption in a Web Worker (WASM). If you add
// a Content-Security-Policy when hosting, it needs:
//   worker-src 'self' blob:; connect-src https://relayer.testnet.zama.org
//
// Production builds are served at /app/ on the website (the landing page
// lives at /). The dev server stays at /.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/app/" : "/",
  plugins: [react()],
}));
