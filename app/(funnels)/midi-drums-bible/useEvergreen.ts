"use client";
import { useEffect, useState } from "react";
import { DAY_MS, EG_COOKIE, EG_PARAM, nyShort, peekEg, type Personal } from "./evergreen";

// This visitor's own launch (./evergreen.ts), from the ?eg= of an evergreen email's link, kept in a cookie so the
// order page and the checkout (lib/bibleGate.ts) find it too. Null for everyone who didn't come from those emails.
// The page shows what the token says; only the server trusts it, and only signed.

let cached: Pick<Personal, "opens" | "closes"> | null | undefined;

function read(): Pick<Personal, "opens" | "closes"> | null {
  if (cached !== undefined) return cached;
  const url = new URL(location.href);
  const fresh = url.searchParams.get(EG_PARAM);
  let token = fresh;
  if (fresh) {
    const p = peekEg(fresh);
    if (p) {
      const expires = new Date(p.closes + DAY_MS).toUTCString();
      document.cookie = `${EG_COOKIE}=${encodeURIComponent(fresh)}; path=/; expires=${expires}; SameSite=Lax; Secure`;
    }
    // Out of the address bar: a shared link shouldn't carry someone's deadline along.
    url.searchParams.delete(EG_PARAM);
    history.replaceState(history.state, "", url);
  } else {
    const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${EG_COOKIE}=([^;]*)`));
    token = m ? decodeURIComponent(m[1]) : null;
  }
  cached = peekEg(token);
  return cached;
}

export function useEvergreen(enabled: boolean): Pick<Personal, "opens" | "closes"> | null {
  const [p, setP] = useState<Pick<Personal, "opens" | "closes"> | null>(null);
  useEffect(() => {
    if (enabled) setP(read());
  }, [enabled]);
  return p;
}

/**
 * The page's fixed date of the December launch ("December 27") turned into this visitor's own last day, in the
 * text of `root`. The page is prebuilt for everyone, so the swap happens in the browser.
 */
export function useEvergreenDates(enabled: boolean, rootSelector = "main") {
  const p = useEvergreen(enabled);
  useEffect(() => {
    if (!p) return;
    const root = document.querySelector(rootSelector);
    if (!root) return;
    const day = nyShort(p.closes - 60_000);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeValue?.includes("December 27")) n.nodeValue = n.nodeValue.replace(/December 27/g, day);
    }
  }, [p, rootSelector]);
  return p;
}
