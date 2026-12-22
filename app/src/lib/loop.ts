// The judge loop: five things to try in the sample account, ticked off as they
// happen. Kept for this tab only.
export type LoopStep = "refusal" | "deposit" | "reveal" | "exit" | "limits";
export const LOOP: { id: LoopStep; name: string; how: string; href: string }[] = [
  { id: "refusal", name: "Get refused", how: "Press Deposit, then Try deposit anyway. This wallet is not on the Ploutos list, so you get a refusal receipt.", href: "#/vault/ploutos" },
  { id: "deposit", name: "Deposit sealed", how: "Deposit 500 into Hestia: review, then confirm.", href: "#/vault/hestia" },
  { id: "reveal", name: "Reveal, reseal", how: "Press Reveal on your position. It seals itself after 30 seconds, or when you press Hide.", href: "#/portfolio" },
  { id: "exit", name: "Exit, itemised", how: "Open Exit. It is locked, so press +30 days. Then review and confirm to see principal, yield and fee.", href: "#/vault/hestia" },
  { id: "limits", name: "Read the gaps", how: "Last: what we have not tested, in our own words.", href: "/judge/#not-proven" },
];
export const LOOP_KEY = "lat.loop.v1";
const EVENT = "lat-loop";

export function parseLoop(raw: string | null): LoopStep[] | null {
  if (raw === null) return null;
  return LOOP.map((s) => s.id).filter((id) => raw.split(",").includes(id));
}
/** Steps done, or null when the loop is not running. */
export function readLoop(): LoopStep[] | null {
  try { return parseLoop(sessionStorage.getItem(LOOP_KEY)); } catch { return null; }
}
function write(v: string | null) {
  try {
    if (v === null) sessionStorage.removeItem(LOOP_KEY);
    else sessionStorage.setItem(LOOP_KEY, v);
  } catch { return; }
  window.dispatchEvent(new Event(EVENT));
}
export const startLoop = () => write("");
export const stopLoop = () => write(null);
export function mark(id: LoopStep) {
  const done = readLoop();
  if (done && !done.includes(id)) write([...done, id].join(","));
}
export function onLoop(fn: () => void) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
