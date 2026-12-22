// The guided tour of the sample account: five things to do, ticked off as they
// happen. Kept for this tab only.
export type LoopStep = "deposit" | "reveal" | "share" | "withdraw" | "limits";
export const LOOP: { id: LoopStep; name: string; how: string; href: string }[] = [
  { id: "deposit", name: "Deposit", how: "Press Deposit privately, skip the wait, and get your private share. Watch what becomes public: one total, never your part.", href: "#/vault" },
  { id: "reveal", name: "Reveal, then hide", how: "Press Reveal to see your own amount. It hides itself after 30 seconds, or when you press Hide.", href: "#/position" },
  { id: "share", name: "Share, take back", how: "Share your position and look at their screen. Then take it back and look again.", href: "#/position" },
  { id: "withdraw", name: "Withdraw", how: "Press +30 days to earn, then open Withdraw, take it all out, and get your private U back.", href: "#/vault" },
  { id: "limits", name: "Read the gaps", how: "Last: what we have not tested, in our own words.", href: "/judge/#not-proven" },
];
export const LOOP_KEY = "lat.loop.v2";
const EVENT = "lat-loop";

export function parseLoop(raw: string | null): LoopStep[] | null {
  if (raw === null) return null;
  return LOOP.map((s) => s.id).filter((id) => raw.split(",").includes(id));
}
/** Steps done, or null when the tour is not running. */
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
