"use client";
import { useEffect, useState, type ReactNode } from "react";
import s from "./bible.module.css";

// What sits where the Buy button goes, by the launch clock (the server checks the same rules: lib/bibleGate.ts):
//   before 11 AM New York (Dec 21)  the countdown and "Get early access"
//   11 AM to 12 PM                  the list types its email once, then the button
//   from 12 PM                      the button
//   after the launch week           "The launch week is over": the pack is off sale (owner 2026-12-15)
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
  notifyHref,
  w,
}: {
  early: string;
  open: string;
  /** the end of the launch week: from then on there is no button */
  close: string;
  /** a test clock (app/free/bible/launch.ts), never set in production */
  testNow?: number | null;
  cta: ReactNode;
  notifyHref: string;
  w: { countdown: string; early: string; earlyNote: string; listTitle: string; listField: string; listButton: string; listNote: string; closedTitle: string; closedNote: string };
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

  const e = Date.parse(early);
  const o = Date.parse(open);
  // Until the browser knows the time, the server-free default is the teaser (never a button too early).
  const state: State = preview ? "open" : now === null || now < e ? "before" : now < o ? "early" : now < Date.parse(close) ? "open" : "closed";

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

  if (state === "open" || (state === "early" && listed)) return <>{cta}</>;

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

  const left = now === null ? null : Math.max(0, o - now); // to 12 PM New York, the public opening
  const parts: [string, number | null][] = [
    ["days", left === null ? null : Math.floor(left / 86_400_000)],
    ["hours", left === null ? null : Math.floor(left / 3_600_000) % 24],
    ["min", left === null ? null : Math.floor(left / 60_000) % 60],
    ["sec", left === null ? null : Math.floor(left / 1000) % 60],
  ];
  return (
    <div className={s.gate}>
      <p className={s.countLabel}>{w.countdown}</p>
      <div className={s.countRow} aria-label={w.countdown}>
        {parts.map(([k, v]) => (
          <span key={k} className={s.countCell}>
            <b>{v === null ? "--" : String(v).padStart(2, "0")}</b>
            <small>{k}</small>
          </span>
        ))}
      </div>
      <a className={s.earlyBtn} data-notify href={notifyHref}>
        {w.early}
      </a>
      <p className={s.gateNote}>{w.earlyNote}</p>
    </div>
  );
}
