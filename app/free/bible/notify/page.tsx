import type { Metadata } from "next";
import { poppins } from "@/app/shop/fonts";
import { videos } from "../[n]/videos";
import { redirect } from "next/navigation";
import { LAUNCH, launchLink, launchNow, testNow } from "../launch";
import RefreshAt from "../RefreshAt";
import Join from "./Join";
import s from "../[n]/bible.module.css";
import { FREE_TRACKING_JS } from "../../tracking";

export const metadata: Metadata = { title: "Get in first · MIDI DRUMS BIBLE · Grind Studio", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function Notify({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const now = launchNow();
  if (now >= Date.parse(LAUNCH.early)) redirect(launchLink("/midi-drums-bible", await searchParams));
  const search = await searchParams;
  const live = videos(now).filter((v) => v.wistiaId);
  return (
    <main className={`${s.page} ${s.notify} ${poppins.variable}`}>
      <div className={s.glow} aria-hidden />
      <img className={s.logo} src="/funnels/shop/logo.webp" alt="Grind Studio" width={300} height={35} fetchPriority="high" />
      <div className={s.date}>
        <span>Save the date</span>
        <b>December 21</b>
        <span>12 PM New York · 6 PM Rome</span>
      </div>
      <h1 className={s.h1}>The biggest drum pack we ever made comes out</h1>
      <div className={s.lines}>
        <p>48 drum styles. Drop a full song into your DAW or build it part by part.</p>
        <p>Join the list. We’ll email your link at 11 AM New York time, an hour before everyone else gets in.</p>
      </div>
      {testNow() === null && <RefreshAt delay={Date.parse(LAUNCH.early) - now} />}
      <Join />
      {live.length > 0 && (
        <p className={s.foot}>
          While you wait, watch <a href={launchLink(`/free/bible/${live[live.length - 1].n}`, search)}>video {live[live.length - 1].n}</a>.
        </p>
      )}
      <script dangerouslySetInnerHTML={{ __html: FREE_TRACKING_JS }} />
    </main>
  );
}
