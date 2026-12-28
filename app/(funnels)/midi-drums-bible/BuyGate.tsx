"use client";

import { useEffect, useState } from "react";
import { timeLeft } from "./EndsIn";
import s from "./bible.module.css";

// Access is decided on the server. Render the first digits there too, then measure
// elapsed time locally so a device with a wrong date still shows the buyer's window.
export function InvitationClock({ remaining, frozen, label }: { remaining: number; frozen: boolean; label: string }) {
  const [left, setLeft] = useState(remaining);
  useEffect(() => {
    setLeft(remaining);
    if (frozen) return;
    const end = Date.now() + remaining;
    const timer = setInterval(() => {
      const ms = end - Date.now();
      setLeft(ms);
      if (ms <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [remaining, frozen]);

  return (
    <div className={s.clock} role="timer" aria-label={label}>
      <p className={s.countLabel}>{label}</p>
      <div className={s.countRow}>
        {timeLeft(left).map(([k, v]) => (
          <span key={k} className={s.countCell}>
            <b>{v}</b>
            <small>{k}</small>
          </span>
        ))}
      </div>
    </div>
  );
}
