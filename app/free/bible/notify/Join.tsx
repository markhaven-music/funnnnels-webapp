"use client";
import { useState } from "react";
import { SMS_CONSENT } from "../smsConsent";
import s from "../[n]/bible.module.css";

// Dial codes for the phone field, US first and preselected (most buyers).
const DIAL: [string, string, string][] = [
  ["US", "🇺🇸", "+1"], ["CA", "🇨🇦", "+1"], ["GB", "🇬🇧", "+44"], ["AU", "🇦🇺", "+61"], ["NZ", "🇳🇿", "+64"],
  ["IE", "🇮🇪", "+353"], ["DE", "🇩🇪", "+49"], ["FR", "🇫🇷", "+33"], ["IT", "🇮🇹", "+39"], ["ES", "🇪🇸", "+34"],
  ["NL", "🇳🇱", "+31"], ["BE", "🇧🇪", "+32"], ["CH", "🇨🇭", "+41"], ["AT", "🇦🇹", "+43"], ["SE", "🇸🇪", "+46"],
  ["NO", "🇳🇴", "+47"], ["DK", "🇩🇰", "+45"], ["FI", "🇫🇮", "+358"], ["PL", "🇵🇱", "+48"], ["PT", "🇵🇹", "+351"],
  ["BR", "🇧🇷", "+55"], ["MX", "🇲🇽", "+52"], ["ZA", "🇿🇦", "+27"], ["NG", "🇳🇬", "+234"], ["JP", "🇯🇵", "+81"],
  ["IN", "🇮🇳", "+91"], ["AE", "🇦🇪", "+971"],
];

export default function Join() {
  const [sms, setSms] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("busy"); setErr("");
    const src = Object.fromEntries(new URLSearchParams(location.search));
    const r = await fetch("/api/checkout/bible", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"), email: f.get("email"), company: f.get("company"), page: location.origin + location.pathname, src,
        ...(sms ? { sms: true, consent: SMS_CONSENT, country: f.get("country"), phone: f.get("phone") } : {}),
      }),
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
      if (d.joined) w.fbq?.("track", "Lead", { content_name: "MIDI DRUMS BIBLE early access" }, vid ? { eventID: `lead_${vid}_${new Date().toISOString().slice(0, 10)}` } : undefined);
      setErr(d.warning || "");
      setState("done");
    }
    else { setState("idle"); setErr(d.error || "Something went wrong. Try again."); }
  }
  if (state === "done")
    return (
      <div className={s.joined} role="status">
        <b>You&apos;re on the list.</b>
        <span>Check your email on December 21 at 11 AM New York time. If you miss the email, come back here and enter the same email address.</span>
        {err && <span>{err}</span>}
      </div>
    );
  return (
    <form className={s.form} onSubmit={submit}>
      <input name="name" aria-label="First name" placeholder="First name (optional)" autoComplete="given-name" />
      <input name="email" type="email" required aria-label="Email" placeholder="Email" autoComplete="email" />
      <input name="company" tabIndex={-1} autoComplete="off" className={s.hp} aria-hidden />
      <label className={s.consent}>
        <input type="checkbox" name="sms" checked={sms} onChange={(e) => setSms(e.target.checked)} disabled={state === "busy"} />
        <span><b>Text me too (if available)</b><br />{SMS_CONSENT}</span>
      </label>
      {sms && (
        <>
          <div className={s.phone} data-clarity-mask="true">
            <select name="country" aria-label="Country code" defaultValue="US">
              {DIAL.map(([region, flag, code]) => <option key={region} value={region}>{flag} {code}</option>)}
            </select>
            <input name="phone" type="tel" required maxLength={40} autoComplete="tel" aria-label="Mobile number" placeholder="Mobile number" />
          </div>
          <small>Already on the list? Use the same email and number. Check your inbox either way.</small>
        </>
      )}
      <button disabled={state === "busy"}>{state === "busy" ? "Saving…" : <>Get early access<span className={s.arrow}>→</span></>}</button>
      {err && <p className={s.err} role="alert">{err}</p>}
      <small>Updates for this launch only. <a href="/terms-and-conditions">Terms</a> · <a href="/privacy-policy">Privacy</a></small>
    </form>
  );
}
