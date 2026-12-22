export type AppMode = "sample" | "live";
/** The sample account's saved state, for this tab. */
export const SAMPLE_KEY = "lat.sample.v2";
export const MODE_KEY = "kal.mode.v1";

/** Sample is a session choice, so a reload in the same tab stays in sample. */
export function initialMode(search: string, hash: string, stored: string | null): AppMode {
  if (hash.startsWith("#/claim")) return hash.includes("sample=1") ? "sample" : "live";
  if (new URLSearchParams(search).has("sample")) return "sample";
  return stored === "sample" ? "sample" : "live";
}

export function modeSearch(search: string, mode: AppMode): string {
  const params = new URLSearchParams(search);
  if (mode === "sample") params.set("sample", "1");
  else params.delete("sample");
  const next = params.toString();
  return next ? `?${next}` : "";
}
