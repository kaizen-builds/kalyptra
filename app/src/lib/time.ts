// Human times for locks and receipts: local date and time with the time zone
// named, plus how long until. Seconds since the epoch in, text out.

export function whenTz(s: number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(s * 1000));
}

/** "in 23 h 10 min", "in 2 days 4 h", "in under a minute", or "now". */
export function untilLabel(s: number, now: number = Math.floor(Date.now() / 1000)): string {
  const d = Math.floor(s - now);
  if (d <= 0) return "now";
  if (d < 60) return "in under a minute";
  const days = Math.floor(d / 86_400);
  const h = Math.floor((d % 86_400) / 3_600);
  const m = Math.floor((d % 3_600) / 60);
  if (days > 0) return `in ${days} ${days === 1 ? "day" : "days"}${h ? ` ${h} h` : ""}`;
  if (h > 0) return `in ${h} h${m ? ` ${m} min` : ""}`;
  return `in ${m} min`;
}

/** "22 Dec 2026, 14:05 GMT+1 (in 23 h 10 min)". */
export function unlockLabel(s: number, now?: number): string {
  return `${whenTz(s)} (${untilLabel(s, now)})`;
}
