import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The Zama web() relayer runs encryption in a Web Worker (WASM). If you add
// a Content-Security-Policy when hosting, it needs:
//   worker-src 'self' blob:; connect-src https://relayer.testnet.zama.org
//
// Production builds are served at /app/ on the website (the landing page
// lives at /). The dev server stays at /.
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const buildId = env.VITE_BUILD_ID || env.VERCEL_GIT_COMMIT_SHA || env.GITHUB_SHA || "local";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/app/" : "/",
  plugins: [react()],
  define: { __BUILD_ID__: JSON.stringify(buildId) },
}));
