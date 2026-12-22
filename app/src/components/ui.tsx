// The amount box, used on every form.
import type { ReactNode } from "react";

/** Big amount input with a token chip. */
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
