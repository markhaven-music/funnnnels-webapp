"use client";

import { useState } from "react";
import l from "./login.module.css";

const ERRORS: Record<string, string> = {
  wrong: "Wrong password.",
  wait: "Too many wrong passwords. Try again in 10 minutes.",
  off: "No password is set on the server (ADMIN_PASSWORD).",
};

export function LoginForm({ next }: { next: string }) {
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) return window.location.replace(next);
      const r = await res.json().catch(() => ({}));
      setError(ERRORS[r.error] ?? "That didn't work. Try again.");
    } catch {
      setError("No connection. Try again.");
    }
    setBusy(false);
  }

  return (
    <form className={l.form} onSubmit={submit}>
      {/* the name password managers save the password under */}
      <input type="text" name="username" autoComplete="username" value="funnnnels" readOnly hidden />
      <label className={l.label} htmlFor="password">
        Password
      </label>
      <div className={l.field}>
        <input
          id="password"
          name="password"
          className={l.input}
          type={shown ? "text" : "password"}
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "login-error" : undefined}
        />
        <button type="button" className={l.show} onClick={() => setShown((s) => !s)} aria-pressed={shown} aria-controls="password">
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {error && (
        <p id="login-error" className={l.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={`btn primary ${l.submit}`} disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
