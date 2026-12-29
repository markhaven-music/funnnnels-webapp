"use client";

import { useEffect, useState } from "react";

/** The time left as [name, two digits]: days, hours, min, sec. Never below zero. */
export function timeLeft(ms: number): [string, string][] {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return [
    ["days", two(Math.floor(sec / 86_400))],
    ["hours", two(Math.floor(sec / 3600) % 24)],
    ["min", two(Math.floor(sec / 60) % 60)],
    ["sec", two(sec % 60)],
  ];
}

/** The server supplies the remaining time. Do not rely on the phone's clock. */
export function EndsIn({ remaining, label, frozen }: { remaining: number; label: string; frozen: boolean }) {
  const [left, setLeft] = useState(remaining);
  useEffect(() => {
    if (frozen) return;
    const end = Date.now() + remaining;
    const t = setInterval(() => {
      const ms = end - Date.now();
      if (ms <= 0) {
        clearInterval(t);
        setLeft(0);
      } else setLeft(ms);
    }, 1000);
    return () => clearInterval(t);
  }, [remaining, frozen]);
  if (left <= 0) return <span role="status"> · Your invitation has ended</span>;
  const [d, h, m, x] = timeLeft(left).map(([, v]) => v);
  return (
    <span role="timer" aria-label={label} style={{ whiteSpace: "nowrap" }}>
      {" · "}{label} <b style={{ fontVariantNumeric: "tabular-nums" }}>{`${Number(d)}d ${h}:${m}:${x}`}</b>
    </span>
  );
}
