"use client";

import { useCallback, useEffect, useState } from "react";
import { isScope, type Scope } from "@/lib/launchApart";
import s from "./scopeSwitch.module.css";

// "Launches + Black Friday": counts them in every number of the home and the funnel cards, or in none (lib/launchApart.ts).

const SCOPE_KEY = "fv:scope";

/** The side picked, remembered in this browser; null until it's been read, so the numbers load once, for the right side. */
export function useScope(): [Scope | null, (x: Scope) => void] {
  const [scope, setScope] = useState<Scope | null>(null);
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(SCOPE_KEY);
    } catch {
      // private window: the default
    }
    setScope(isScope(saved) ? saved : "everyday");
  }, []);
  const pick = useCallback((x: Scope) => {
    setScope(x);
    try {
      localStorage.setItem(SCOPE_KEY, x);
    } catch {
      // not remembered, still switched
    }
  }, []);
  return [scope, pick];
}

export function ScopeSwitch({ value, onChange }: { value: Scope; onChange: (x: Scope) => void }) {
  const on = value === "everything";
  return (
    <button type="button" role="switch" aria-checked={on} className={`${s.switch} ${on ? s.on : ""}`} onClick={() => onChange(on ? "everyday" : "everything")}>
      <span className={s.track} aria-hidden>
        <span className={s.thumb} />
      </span>
      Launches + Black Friday
      <b className={s.state}>{on ? "included" : "left out"}</b>
    </button>
  );
}
