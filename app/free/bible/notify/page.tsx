import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { poppins } from "@/app/shop/fonts";
import { bibleAccess } from "@/lib/bibleGate";
import { episodeAt, formatDay } from "@/lib/bibleSeries";
import { launchLink, launchNow, testNow } from "../launch";
import RefreshAt from "../RefreshAt";
import Join from "./Join";
import s from "../[n]/bible.module.css";
import { FREE_TRACKING_JS } from "../../tracking";

export const metadata: Metadata = { title: "Early access · MIDI DRUMS BIBLE · GRIND STUDIO", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Notify({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const search = await searchParams;
  const access = await bibleAccess();
  const now = launchNow();
  if (!access || now >= access.series.early) redirect(launchLink("/midi-drums-bible", search));
  const { series } = access;
  const n = episodeAt(series, now);
  return (
    <main className={`${s.page} ${s.notify} ${poppins.variable}`}>
      <div className={s.glow} aria-hidden />
      <img className={s.logo} src="/funnels/shop/logo.webp" alt="Grind Studio" width={300} height={35} fetchPriority="high" />
      <div className={s.date}>
        <span>MIDI DRUMS BIBLE</span>
        <b>{formatDay(series.early)}</b>
        <span>11 AM · New York time</span>
      </div>
      <h1 className={s.h1}>{series.listed ? "You’re on the list." : "Get in an hour early."}</h1>
      <div className={s.lines}>
        <p>1,920 full drum tracks in 48 styles. Six bonuses.</p>
        <p>{series.listed
          ? "Open your invitation here or in your account at 11 AM. If you’re subscribed, we’ll email you the link too."
          : "Your group gets in at noon. Join the early list to open the pack at 11 AM."}</p>
      </div>
      {testNow() === null && <RefreshAt delay={series.early - now} />}
      {!series.listed && <Join />}
      <p className={s.foot}><a href={launchLink(`/free/bible/${n}`, search)}>Watch video {n}</a></p>
      <script dangerouslySetInnerHTML={{ __html: FREE_TRACKING_JS }} />
    </main>
  );
}
