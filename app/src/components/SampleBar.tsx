// What the sample account is, a way to start it again, and the judge loop.
import { useEffect, useState } from "react";

import { LOOP, mark, onLoop, readLoop, startLoop, stopLoop } from "../lib/loop";
import { SAMPLE_START } from "../lib/sample";

export function SampleBar({ onReset }: { onReset: () => void }) {
  const [done, setDone] = useState(readLoop);
  useEffect(() => onLoop(() => setDone(readLoop())), []);
  // Already on the step's page? Then there is nowhere to be taken.
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    on();
    window.addEventListener("hashchange", on);
    window.addEventListener("popstate", on);
    return () => { window.removeEventListener("hashchange", on); window.removeEventListener("popstate", on); };
  }, [done]);
  const next = done && LOOP.find((s) => !done.includes(s.id));
  return (
    <div className="wrap sbar">
      <p>
        <b>Sample account.</b> It starts with {SAMPLE_START}. Nothing is sent on chain.{" "}
        <button type="button" className="linkish" onClick={() => { onReset(); if (done) startLoop(); }}>Reset sample</button>
        {!done && <>{" · "}<button type="button" className="linkish" onClick={startLoop}>Start the judge loop</button></>}
      </p>
      {done && (
        <section className="loop" aria-label="Judge loop" data-testid="loop">
          <div className="loop-h">
            <b>Judge loop, about 90 seconds</b>
            <button type="button" className="linkish" onClick={stopLoop}>Close</button>
          </div>
          <ol>
            {LOOP.map((s) => (
              <li key={s.id} className={done.includes(s.id) ? "past" : s === next ? "now" : ""} aria-current={s === next ? "step" : undefined}>
                {done.includes(s.id) && <span className="sr">Done: </span>}{s.name}
              </li>
            ))}
          </ol>
          {next ? (
            <div className="loop-n" aria-live="polite">
              <p>{next.how}</p>
              {next.href !== hash && <a className="btn go sm" href={next.href} onClick={(e) => {
                if (next.id !== "limits") return window.scrollTo({ top: 0 });
                // Ticking the last step removes this link, so follow it by hand.
                e.preventDefault();
                mark("limits");
                window.location.assign(next.href);
              }}>
                {next.id === "limits" ? "Read them" : "Take me there"}
              </a>}
            </div>
          ) : (
            <div className="loop-n">
              <p>All five done. This was the sample. The same steps on the real chain are on the judge page.</p>
              <a className="btn go sm" href="/judge/">Run the live checks</a>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/** Counts down to the moment a revealed amount hides itself. */
export function SealsIn({ seconds = 30 }: { seconds?: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const end = Date.now() + seconds * 1000;
    const t = window.setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 500);
    return () => window.clearInterval(t);
  }, [seconds]);
  return <small className="seals" data-testid="seals">Seals again in {left} s</small>;
}
