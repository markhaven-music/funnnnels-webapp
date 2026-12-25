import type { Metadata } from "next";
import { safeNext } from "@/lib/adminSession";
import { LoginForm } from "./LoginForm";
import l from "./login.module.css";

export const metadata: Metadata = { title: "Sign in | funnnnels", robots: { index: false, follow: false } };

// Sign in to the dashboard. proxy.ts sends here whoever isn't, with ?next= the page they asked for
// (and whoever already is, straight to that page).
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <main className={l.page}>
      <div className={l.box}>
        <div className={l.brand}>
          <img src="/funnels/dashboard/brand-mark.webp" width={52} height={52} alt="" />
          <h1 className={`brand-name ${l.name}`}>
            <b>funn</b>
            <i>nn</i>
            <b>els</b>
          </h1>
        </div>
        <LoginForm next={safeNext(next)} />
        <img className={l.studio} src="/funnels/dashboard/grind-studio.webp" width={480} height={54} alt="GRIND STUDIO" />
      </div>
    </main>
  );
}
