"use client";
import { useEffect, useState } from "react";
import s from "./bible.module.css";

// Use the server's clock so a device in another time zone sees the same deadline.
export default function Countdown({ remaining, frozen, label }: { remaining: number; frozen: boolean; label: string }) {
  const [left, setLeft] = useState(remaining);
  useEffect(() => {
    setLeft(remaining);
    if (frozen) return;
    const end = Date.now() + remaining;
    const t = setInterval(() => setLeft(Math.max(0, end - Date.now())), 1000);
    return () => clearInterval(t);
  }, [remaining, frozen]);
  const parts: [string, number | null][] = [
    ["days", left === null ? null : Math.floor(left / 86_400_000)],
    ["hours", left === null ? null : Math.floor(left / 3_600_000) % 24],
    ["min", left === null ? null : Math.floor(left / 60_000) % 60],
    ["sec", left === null ? null : Math.floor(left / 1000) % 60],
  ];
  return (
    <div className={s.count} aria-label={label}>
      <span className={s.countLabel}>{label}</span>
      <div className={s.countRow}>
        {parts.map(([k, v]) => (
          <span key={k} className={s.countCell}>
            <b>{v === null ? "--" : String(v).padStart(2, "0")}</b>
            <small>{k}</small>
          </span>
        ))}
      </div>
    </div>
  );
}
