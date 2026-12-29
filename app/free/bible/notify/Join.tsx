"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import s from "../[n]/bible.module.css";

export default function Join() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function reserve() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/checkout/bible/early", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reserve: true }),
    }).catch(() => null);
    if (response?.ok || response?.status === 410) {
      router.refresh();
    } else {
      setError("We couldn’t save your spot. Please try again.");
      setBusy(false);
    }
  }
  return (
    <div className={s.form}>
      <button type="button" disabled={busy} onClick={reserve}>{busy ? "Saving…" : "Get early access"}</button>
      {error && <p className={s.err} role="alert">{error}</p>}
      <small>Your spot is linked to your purchase. Your email preferences stay the same.</small>
    </div>
  );
}
