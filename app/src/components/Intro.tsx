import { useEffect, useState } from "react";

// First-visit onboarding: short slides with progress bars, Next, Back and
// Skip. It never moves on by itself. Shown once per browser; reopen with ?intro=1.
const KEY = "kal.intro.v1";

type Slide = { title: string; body: string; art: "profile" | "temple" | "nike" };
const SLIDES: Slide[] = [
  {
    title: "Earn in the open. Hold in private.",
    body: "Lattice vaults are built to sit on top of BNB Chain markets. Your amount is encrypted with Zama FHE, so the chain sees that you deposited, never how much.",
    art: "profile",
  },
  {
    title: "You see every reader first",
    body: "You can always read your position. A vault's named auditor can too, permanently, and you see who before you deposit. You can also share read access that expires, and revoke it.",
    art: "nike",
  },
  {
    title: "Testnet, and honest about it",
    body: "Strategies are mocks and the APY is simulated. With a wallet you add BNB testnet, mint test USDC and shield it into cUSDC. The shield amount is public. No wallet? The sample runs the same checks in your browser.",
    art: "temple",
  },
];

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

export type IntroChoice = "sample" | "browse" | "wallet";

export function Intro({ onDone }: { onDone: (choice: IntroChoice) => void }) {
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];

  const finish = (choice: IntroChoice) => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* private mode: show again next time */
    }
    onDone(choice);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, SLIDES.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
      if (e.key === "Escape") finish("browse");
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <div className="intro" role="dialog" aria-modal="true" aria-label="Welcome to Lattice">
      <div
        className={`intro-art a-${s.art}`}
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}art/${s.art}.webp)` }}
        aria-hidden="true"
      />
      <div className="intro-top">
        <div className="intro-bars" aria-hidden="true">
          {SLIDES.map((_, n) => (
            <span key={n} className={n < i ? "done" : n === i ? "now" : ""}>
              <i />
            </span>
          ))}
        </div>
        <div className="intro-head">
          <span className="intro-who">
            <b>Lattice</b>
            <small>
              {i + 1} of {SLIDES.length}
            </small>
          </span>
          {!last && (
            <button type="button" className="intro-skip" onClick={() => finish("browse")}>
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
            <button type="button" className="intro-go" onClick={() => finish("sample")}>
              Try the sample account
            </button>
            <button type="button" className="intro-alt" onClick={() => finish("wallet")}>
              Connect a wallet
            </button>
            <button type="button" className="intro-alt" onClick={() => finish("browse")}>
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
