// Shared presentational pieces for the app screens. No chain logic here.
import { useEffect, useRef, type ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  home: <path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z" />,
  send: (
    <>
      <path d="M4 12 20 4l-6 16-3-7z" />
      <path d="M11 13l9-9" />
    </>
  ),
  add: <path d="M12 5v14M5 12h14" />,
  out: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  mint: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9 12h6" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 1 0-5.6l2.4-2.4a4 4 0 0 1 5.6 5.6L16.5 13" />
      <path d="M14 10a4 4 0 0 1 0 5.6L11.6 18A4 4 0 0 1 6 12.4L7.5 11" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <circle cx="17" cy="9.5" r="2.5" />
      <path d="M3 19c.6-3.5 2.8-5.5 6-5.5s5.4 2 6 5.5M15.5 14c2.8 0 4.8 1.6 5.5 5" />
    </>
  ),
  prove: (
    <>
      <path d="M12 3l7 2.7V11c0 4.8-3 7.9-7 9.5C8 18.9 5 15.8 5 11V5.7z" />
      <path d="M9 11.5l2.2 2.2L15.5 9.5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};

export function I({ n }: { n: keyof typeof PATHS }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[n]}
    </svg>
  );
}

/** Six dots standing in for a hidden number. */
export function Dots() {
  return (
    <span className="dots" aria-label="Hidden">
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

/** Collapsed "how this works" box, for the technical detail. */
export function More({ label = "How this works", children }: { label?: string; children: ReactNode }) {
  return (
    <details className="more">
      <summary>{label}</summary>
      <div>{children}</div>
    </details>
  );
}

/** Big serif amount input with a token chip. */
export function AmountField({
  id,
  label,
  value,
  onChange,
  token,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  token: string;
  children?: ReactNode;
}) {
  return (
    <div className="f">
      <label className="lbl" htmlFor={id}>
        {label}
      </label>
      <div className="big">
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <span className="tok">
          <i>$</i>
          {token}
        </span>
      </div>
      {children}
    </div>
  );
}

/** Pressed-button choice row. */
export function Choice<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { v: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="opt" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Side drawer on desktop, bottom sheet on phones. Esc or the scrim closes it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => ref.current?.querySelector<HTMLElement>("input,button.btn")?.focus(), 60);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="hd">
          <h2>{title}</h2>
          <button type="button" className="x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

/** Who-can-see-what table, shown on Home only. */
export function WhoSees() {
  return (
    <section className="who">
      <div className="sec-t">
        <h2>Who can see what</h2>
      </div>
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>What</th>
              <th>Who can read it</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Your private balance</td><td>Only you</td></tr>
            <tr><td>Amounts you send, pay or put in a link</td><td>You and the person who gets it</td></tr>
            <tr><td>A proof of funds</td><td>Everyone, but only yes or no</td></tr>
            <tr><td>Wallet addresses and times</td><td>Everyone (amounts are hidden, not who)</td></tr>
            <tr><td>Adding money and cashing out</td><td>Everyone: those amounts are public</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "#";
  return parts
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
