"use client";
import { useState } from "react";
import s from "../[n]/bible.module.css";

export default function Join() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("busy"); setErr("");
    const src = Object.fromEntries(new URLSearchParams(location.search));
    const r = await fetch("/api/checkout/bible", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: f.get("name"), email: f.get("email"), company: f.get("company"), page: location.href, src }),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (r?.status === 410) {
      location.assign("/midi-drums-bible" + location.search);
      return;
    }
    if (r?.ok) {
      // Meta learns from the signup (the ad set can then look for people who join, not cheap clicks).
      const w = window as unknown as { fbq?: (...a: unknown[]) => void };
      const vid = (document.cookie.match(/(?:^|; )ft_vid=([^;]*)/) || [])[1] || "";
      w.fbq?.("track", "Lead", { content_name: "MIDI DRUMS BIBLE early access" }, vid ? { eventID: `lead_${vid}_${new Date().toISOString().slice(0, 10)}` } : undefined);
      setState("done");
    }
    else { setState("idle"); setErr(d.error || "Something went wrong. Try again."); }
  }
  if (state === "done")
    return (
      <div className={s.joined}>
        <b>You&apos;re on the list.</b>
        <span>Check your email on December 21 at 11 AM New York time. If you miss the email, come back here and enter the same email address.</span>
      </div>
    );
  return (
    <form className={s.form} onSubmit={submit}>
      <input name="name" placeholder="First name" autoComplete="given-name" />
      <input name="email" type="email" required placeholder="Email" autoComplete="email" />
      <input name="company" tabIndex={-1} autoComplete="off" className={s.hp} aria-hidden />
      <button disabled={state === "busy"}>{state === "busy" ? "Saving…" : <>Get early access<span className={s.arrow}>→</span></>}</button>
      {err && <p className={s.err}>{err}</p>}
      <small>Email updates for this launch only. <a href="/terms-and-conditions">Terms</a> · <a href="/privacy-policy">Privacy</a></small>
    </form>
  );
}
