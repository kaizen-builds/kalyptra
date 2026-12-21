import { useEffect, useState } from "react";

// First-visit onboarding: short slides with progress bars, Next, Back and
// Skip. It never moves on by itself. Shown once per browser; reopen with ?intro=1.
const KEY = "kal.intro.v1";

type Slide = { title: string; body: string; art: "profile" | "temple" | "nike" };
const SLIDES: Slide[] = [
  { title: "Welcome to Lattice", body: "Yield vaults for USDC where the amount is encrypted. The chain sees that you deposited, not how much.", art: "profile" },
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
    body: "A vault can name an auditor who can always read positions in it. You see who, with the address, before you deposit. You can also give an auditor you pick access that expires, and revoke it. Nobody else can read your position, the curator included.",
    art: "profile",
  },
  {
    title: "How you get in",
    body: "With a wallet: add BNB testnet, get free test BNB for gas, mint test USDC, shield it into cUSDC (Zama's confidential USDC), then deposit. The app walks you through each step.",
    art: "nike",
  },
  {
    title: "Live on testnet, honestly labelled",
    body: "The vaults are live on BNB Chain testnet. Strategies are mocks and the APY is simulated. No wallet? The sample account runs the same checks in your browser.",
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
      // Escape deliberately does nothing: onboarding moves only by
      // Next, Back, Skip or a final choice, so it cannot vanish by accident.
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
