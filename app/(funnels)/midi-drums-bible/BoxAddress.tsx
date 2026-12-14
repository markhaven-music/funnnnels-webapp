"use client";
import { useState } from "react";

// The Collector Box shipping form on the thank-you page (/api/checkout/bible/box). White fields, dark text
// (owner 2026-11-27: "fai i campi fields per i forms sempre bianchi").

const FIELDS: [string, string, boolean, string?][] = [
  ["ship_name", "Full name", true, "name"],
  ["line1", "Street and number", true, "address-line1"],
  ["line2", "Apartment, floor (optional)", false, "address-line2"],
  ["city", "City", true, "address-level2"],
  ["region", "State or region (optional)", false, "address-level1"],
  ["postal", "Postal code", true, "postal-code"],
  ["country", "Country", true, "country-name"],
  ["phone", "Phone, for the courier (optional)", false, "tel"],
];

const field: React.CSSProperties = { width: "100%", padding: "14px 16px", border: 0, borderRadius: 4, background: "#fff", color: "#111", font: "inherit", fontSize: 16 };

export function BoxAddress({ order }: { order: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState("");
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (order === "preview") return setState("done");
    const body = { order, ...Object.fromEntries(new FormData(e.currentTarget)) };
    setState("busy");
    setErr("");
    const r = await fetch("/api/checkout/bible/box", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok) setState("done");
    else {
      setState("idle");
      setErr(d.error || "Something went wrong. Try again.");
    }
  }
  return (
    <section id="box" style={{ maxWidth: 560, margin: "36px auto 0", textAlign: "left", scrollMarginTop: 24 }}>
      <h2 style={{ margin: "0 0 8px", fontSize: 24 }}>Where do we ship your Collector Box?</h2>
      {state === "done" ? (
        <p>Got it. Your box ships to this address in early January, and you get an email with tracking when it leaves.</p>
      ) : (
        <form onSubmit={send} style={{ display: "grid", gap: 10 }}>
          <p style={{ margin: "0 0 6px", opacity: 0.8 }}>You have one of the 10. Tell us where it goes.</p>
          {FIELDS.map(([name, label, required, auto]) => (
            <input key={name} name={name} required={required} placeholder={label} aria-label={label} autoComplete={auto} style={field} />
          ))}
          <button disabled={state === "busy"} style={{ padding: "16px", border: 0, borderRadius: 4, background: "#f5b800", color: "#000", fontWeight: 800, fontSize: 17, cursor: "pointer" }}>
            {state === "busy" ? "Saving…" : "Ship it here"}
          </button>
          {err && <p style={{ color: "#c0392b", margin: 0 }}>{err}</p>}
        </form>
      )}
    </section>
  );
}
