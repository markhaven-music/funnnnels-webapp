import type { Metadata } from "next";
import { poppins } from "@/app/shop/fonts";
import { videos } from "../[n]/videos";
import { CONSENT_TEXT } from "../launch";
import Join from "./Join";
import s from "../[n]/bible.module.css";
import { FREE_TRACKING_JS } from "../../tracking";

// m.thegrind.studio/free/bible/notify: the early-access list for the launch (user, 11-27: "e dove si
// registrano per l'evento? per precedenza"). Modelled on Cymatics' early-access pages: a fixed release
// moment, a 1-hour head start as the reason to join, email + phone with an SMS consent box, few texts.
export const metadata: Metadata = { title: "Get in first · MIDI DRUMS BIBLE · Grind Studio", robots: { index: false } };

export const revalidate = 300; // a video counts as out from its `opens` time (videos.ts)

export default function Notify() {
  const live = videos().filter((v) => v.wistiaId);
  return (
    <main className={`${s.page} ${poppins.variable}`}>
      <div className={s.glow} aria-hidden />
      <img className={s.logo} src="/funnels/shop/logo.webp" alt="Grind Studio" width={300} height={35} fetchPriority="high" />
      <div className={s.date}>
        <span>Save the date</span>
        <b>December 21</b>
        <span>12 PM New York · 6 PM Rome</span>
      </div>
      <h1 className={s.h1}>The biggest drum pack we ever made comes out</h1>
      <div className={s.lines}>
        <p>Nobody has ever put this much in one drum pack. Not us, not anyone.</p>
        <p>Join the list and you get in 1 hour before everyone else, with every launch bonus still there.</p>
      </div>
      <Join consent={CONSENT_TEXT} />
      {live.length > 0 && (
        <p className={s.foot}>
          While you wait, watch <a href={`/free/bible/${live[live.length - 1].n}`}>video {live[live.length - 1].n}</a>.
        </p>
      )}
      <script dangerouslySetInnerHTML={{ __html: FREE_TRACKING_JS }} />
    </main>
  );
}
