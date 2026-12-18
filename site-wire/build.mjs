import { build } from "esbuild";
await build({
  entryPoints: ["src/wire.js"],
  bundle: true,
  format: "esm",
  splitting: true,
  platform: "browser",
  target: "es2020",
  minify: true,
  outdir: "public/k6",
  entryNames: "[name]",
  chunkNames: "c-[hash]",
  external: ["node:*"],
  logLevel: "info",
});
