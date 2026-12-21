import { useEffect, useState } from "react";

// First-visit onboarding: short story-style slides with progress bars and Skip.
// Shown once per browser; reopen with ?intro=1.
const KEY = "kal.intro.v1";

type Slide = { title: string; body: string; art: "profile" | "temple" | "nike" };
const SLIDES: Slide[] = [
  { title: "Welcome to Kalyptra", body: "Confidential vaults on top of existing markets. Liquidity stays where it is. Your position stays encrypted.", art: "profile" },
  {
    title: "Your amounts stay sealed",
    body: "Deposits and positions are encrypted with Zama FHE. The chain does the maths without seeing the numbers.",
    art: "temple",
  },
  {
    title: "Checks that don't leak",
    body: "Every deposit passes five entry checks. If one fails, nothing moves or it all comes back. Only you learn why.",
    art: "nike",
  },
  {
    title: "You choose who reads",
    body: "Some vaults name one auditor who can read positions. That access is set when the vault is created and cannot be taken back. You see the auditor address before you deposit. Shielding exactly your deposit amount can reveal it, so shield a different amount or shield earlier.",
    art: "profile",
  },
  {
    title: "Live on testnet, honestly labelled",
    body: "The vaults are live on BNB Chain testnet. Strategies are mocks and the APY is simulated. Try the sample first, no wallet needed.",
    art: "temple",
  },
];
// Manual only. No auto-advance: slides move when the user taps Next or Back.

export function shouldShowIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).has("intro")) return true;
  if (window.location.hash.startsWith("#/claim")) return false;
  try {
    return !window.localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export function Intro({ onDone }: { onDone: (useSample: boolean) => void }) {
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];

  const finish = (useSample: boolean) => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* private mode: show again next time */
    }
    onDone(useSample);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, SLIDES.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
      if (e.key === "Escape") finish(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <div className="intro" role="dialog" aria-modal="true" aria-label="Welcome to Kalyptra">
      <div
        className={`intro-art a-${s.art}`}
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}art/${s.art}.webp)` }}
        aria-hidden="true"
      />
      <div className="intro-top">
        <div className="intro-bars" aria-hidden="true">
          {SLIDES.map((_, n) => (
            <span key={n} className={n < i ? "done" : n === i ? "now" : ""}>
              <i key={n === i ? `on-${i}` : "off"}  />
            </span>
          ))}
        </div>
        <div className="intro-head">
          <span className="intro-who">
            <b>Kalyptra</b>
            <small>
              {i + 1} of {SLIDES.length}
            </small>
          </span>
          {!last && (
            <button type="button" className="intro-skip" onClick={() => finish(false)}>
              Skip
            </button>
          )}
        </div>
      </div>

      <button type="button" className="intro-tap prev" aria-hidden="true" tabIndex={-1} onClick={() => setI((n) => Math.max(n - 1, 0))} />
      <button
        type="button"
        className="intro-tap next"
        aria-hidden="true"
        tabIndex={-1}
        onClick={() => setI((n) => Math.min(n + 1, SLIDES.length - 1))}
      />

      <div className="intro-body" aria-live="polite">
        <h2>{s.title}</h2>
        <p>{s.body}</p>
        {!last && (
          <div className="intro-nav">
            <button type="button" className="intro-alt" disabled={i === 0} onClick={() => setI((n) => Math.max(n - 1, 0))}>
              Back
            </button>
            <button type="button" className="intro-go" onClick={() => setI((n) => Math.min(n + 1, SLIDES.length - 1))}>
              Next
            </button>
          </div>
        )}
        {last && (
          <div className="intro-acts">
            <button type="button" className="intro-go" onClick={() => finish(true)}>
              Try the sample account
            </button>
            <button type="button" className="intro-alt" onClick={() => finish(false)}>
              Just browse the vaults
            </button>
            <button type="button" className="intro-back" onClick={() => setI((n) => n - 1)}>
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
