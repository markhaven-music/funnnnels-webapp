"use client";

import { useEffect, useState } from "react";

/** The time left as [name, two digits]: days, hours, min, sec. Never below zero. */
export function timeLeft(ms: number): [string, string][] {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return [
    ["days", two(Math.floor(sec / 86_400))],
    ["hours", two(Math.floor(sec / 3600) % 24)],
    ["min", two(Math.floor(sec / 60) % 60)],
    ["sec", two(sec % 60)],
  ];
}

/** The order page's strip: "Sales close in 3d 11:24:09" (owner 2026-12-24). The dashes hold its place until the browser knows the time. */
export function EndsIn({ close, label, testNow = null }: { close: string; label: string; testNow?: number | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(testNow ?? Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [testNow]);
  const left = now === null ? null : Date.parse(close) - now;
  if (left !== null && left <= 0) return null;
  const [d, h, m, x] = left === null ? ["-", "--", "--", "--"] : timeLeft(left).map(([, v]) => v);
  return (
    <span role="timer" aria-label={label} style={{ whiteSpace: "nowrap" }}>
      {" · "}
      {label} <b style={{ fontVariantNumeric: "tabular-nums" }}>{`${left === null ? d : Number(d)}d ${h}:${m}:${x}`}</b>
    </span>
  );
}
