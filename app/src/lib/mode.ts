export type AppMode = "sample" | "live";
/** The sample account's saved state, for this tab. */
export const SAMPLE_KEY = "lat.sample.v4";

/** The address alone decides. A reload keeps the sample, and a plain link always opens the real vault. */
export function initialMode(search: string): AppMode {
  return new URLSearchParams(search).has("sample") ? "sample" : "live";
}

export function modeSearch(search: string, mode: AppMode): string {
  const params = new URLSearchParams(search);
  if (mode === "sample") params.set("sample", "1");
  else params.delete("sample");
  const next = params.toString();
  return next ? `?${next}` : "";
}
