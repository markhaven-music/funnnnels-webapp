"use client";
import { useEffect, useState, type ReactNode } from "react";
import { timeLeft } from "./EndsIn";
import { useEvergreen, useEvergreenDates } from "./useEvergreen";
import s from "./bible.module.css";

// What sits where the Buy button goes, by the launch clock (the server checks the same rules: lib/bibleGate.ts):
//   before 11 AM New York (Dec 21)  the countdown and "Get early access"
//   11 AM to 12 PM                  the list types its email once, then the button
//   from 12 PM                      the button, with the countdown to the close where `clock` is set
//   after the launch week           "The launch week is over": the pack is off sale (owner 2026-12-15), except for a
//                                   visitor in their own evergreen launch (./evergreen.ts, the ?eg= of its emails):
//                                   their countdown to their opening, then the button and their own close
// ?preview=open shows the button at any time (the owner's preview; tracking is off, see the page's inline script).
// The page is prebuilt, so the state is picked in the browser and moves on by itself when the clock gets there.

type State = "before" | "early" | "open" | "closed";

// All three gates share one server check and the result of a manual sign-in.
let linkCheck: Promise<boolean> | undefined;
const listedEvent = "bible-listed";

export function BuyGate({
  early,
  open,
  close,
  testNow = null,
  cta,
  compact = false,
  clock = false,
  notifyHref,
  w,
  evergreen = false,
}: {
  early: string;
  open: string;
  /** the end of the launch week: from then on there is no button */
  close: string;
  /** a test clock (app/free/bible/launch.ts), never set in production */
  testNow?: number | null;
  cta: ReactNode;
  compact?: boolean;
  /** the countdown to the close above the button while the pack is on sale (owner 2026-12-24) */
  clock?: boolean;
  notifyHref: string;
  /** the evergreen launch is switched on (lib/bibleEvergreen.ts egMode) */
  evergreen?: boolean;
  w: { countdown: string; ends: string; early: string; earlyNote: string; listTitle: string; listField: string; listButton: string; listNote: string; closedTitle: string; closedNote: string };
}) {
  const [now, setNow] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  const [listed, setListed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    setNow(testNow ?? Date.now());
    setPreview(/[?&]preview=open(?:&|$)/.test(location.search));
    const markListed = () => setListed(true);
    window.addEventListener(listedEvent, markListed);
    const listed = /(?:^|;\s*)fv_bible_list=1/.test(document.cookie);
    setListed(listed);
    const url = new URL(location.href);
    const key = url.searchParams.get("k");
    if (key) {
      url.searchParams.delete("k");
      history.replaceState(history.state, "", url);
      if (!listed) {
        linkCheck = fetch("/api/checkout/bible/early", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }),
        }).then((res) => res.ok).catch(() => false);
      }
    }
    linkCheck?.then((ok) => { if (ok) setListed(true); });
    const t = setInterval(() => setNow(testNow ?? Date.now()), 1000);
    return () => {
      clearInterval(t);
      window.removeEventListener(listedEvent, markListed);
    };
  }, [testNow]);

  const personal = useEvergreen(evergreen);
  const launchOver = now !== null && now >= Date.parse(close);
  // After the December launch week, a visitor with their own launch follows their own two times.
  const own = launchOver && personal ? personal : null;
  const e = own ? own.opens : Date.parse(early);
  const o = own ? own.opens : Date.parse(open);
  const c = own ? own.closes : Date.parse(close);
  // Until the browser knows the time, the server-free default is the teaser (never a button too early).
  const state: State = preview ? "open" : now === null || now < e ? "before" : now < o ? "early" : now < c ? "open" : "closed";

  async function join(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const email = new FormData(ev.currentTarget).get("email");
    setBusy(true);
    setErr("");
    const r = await fetch("/api/checkout/bible/early", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) window.dispatchEvent(new Event(listedEvent));
    else setErr(d.error || "Something went wrong. Try again.");
  }

  if (state === "open" || (state === "early" && listed)) {
    return (
      <>
        {clock && now !== null && <Clock label={w.ends} left={c - now} />}
        {cta}
      </>
    );
  }

  if (compact) return null;
  if (now === null) return <div className={`${s.pendingGate} ${clock ? s.pendingClock : ""}`} aria-hidden />;
  if (state === "closed") {
    return (
      <div className={s.gate}>
        <p className={s.gateTitle}>{w.closedTitle}</p>
        <p className={s.gateNote}>{w.closedNote}</p>
      </div>
    );
  }

  if (state === "early") {
    return (
      <form className={s.gate} onSubmit={join}>
        <p className={s.gateTitle}>{w.listTitle}</p>
        <div className={s.gateRow}>
          <input name="email" type="email" required placeholder={w.listField} autoComplete="email" aria-label={w.listField} />
          <button disabled={busy}>{busy ? "Checking…" : w.listButton}</button>
        </div>
        {err && <p className={s.gateErr}>{err}</p>}
        <p className={s.gateNote}>{w.listNote}</p>
      </form>
    );
  }

  if (own) {
    // Their own launch, before their opening: the countdown only (their link comes by email, no list to join).
    return (
      <div className={s.gate}>
        <Clock label={w.countdown} left={o - now} />
      </div>
    );
  }

  return (
    <div className={s.gate}>
      {/* to 12 PM New York, the public opening */}
      <Clock label={w.countdown} left={o - now} />
      <a className={s.earlyBtn} data-notify href={notifyHref}>
        {w.early}
      </a>
      <p className={s.gateNote}>{w.earlyNote}</p>
    </div>
  );
}

/** The page's "December 27" as the evergreen visitor's own last day (mounted once on the sales page). */
export function EvergreenDates({ evergreen }: { evergreen: boolean }) {
  useEvergreenDates(evergreen);
  return null;
}

/** Days, hours, minutes and seconds left. */
function Clock({ label, left }: { label: string; left: number }) {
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
