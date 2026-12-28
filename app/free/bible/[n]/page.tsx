import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { poppins } from "@/app/shop/fonts";
import { bibleAccess } from "@/lib/bibleGate";
import { canBuy, episodeAt, formatDay, opensAt } from "@/lib/bibleSeries";
import { supabase } from "@/lib/supabase";
import { launchLink, launchNow, testNow } from "../launch";
import Comments, { type Comment } from "./Comments";
import RefreshAt from "../RefreshAt";
import Countdown from "./Countdown";
import { VIDEOS } from "./videos";
import s from "./bible.module.css";
import { FREE_TRACKING_JS } from "../../tracking";

export const dynamic = "force-dynamic";
const titles = ["Why your beats stay loops", "The whole song, in the drums", "Find drums for your loop", "Inside the MIDI DRUMS BIBLE"];
// The brand CDN caches even a missing file for a week. Pin the version
// checked in tools/live-check.mjs when the media changes.
const media = (n: string, ext: string) => `/funnels/midi-drums-bible/series/${n}.${ext}?v=1`;

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const { n } = await params;
  return { title: (titles[Number(n) - 1] ?? "MIDI DRUMS BIBLE") + " · GRIND STUDIO", robots: { index: false } };
}

export default async function Page({ params, searchParams }: { params: Promise<{ n: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { n } = await params;
  const v = VIDEOS.find(x => String(x.n) === n);
  if (!v) notFound();
  const search = await searchParams;
  const access = await bibleAccess();
  if (!access) redirect(launchLink("/midi-drums-bible", search));
  const { series } = access;
  const now = launchNow();
  const open = opensAt(series);
  const dates = [series.start, series.second, series.third, open];
  const nextChange = [...dates, series.early, series.close].filter(t => t > now).sort((a,b) => a - b)[0];
  const latest = episodeAt(series, now);
  const sales = canBuy(series, now);
  const available = v.n <= latest;
  const buy = (
    <a className={s.early} href={launchLink("/midi-drums-bible", search)}>
      <span>1,920 drum tracks · 48 styles · Six bonuses</span>
      <b>Get the MIDI DRUMS BIBLE</b>
    </a>
  );
  const { data: comments } = available
    ? await supabase().from("bible_comments").select("id, name, body, created_at").eq("video", v.n).eq("hidden", false).order("created_at", { ascending: false }).limit(200)
    : { data: null };
  return (
    <main className={`${s.page} ${poppins.variable}`}>
      <div className={s.glow} aria-hidden />
      <img className={s.logo} src="/funnels/shop/logo.webp" alt="Grind Studio" width={300} height={35} fetchPriority="high" />
      {nextChange && testNow() === null && <RefreshAt delay={nextChange - now} />}
      <ol className={s.timeline} aria-label="MIDI DRUMS BIBLE launch schedule">
        {dates.map((at, i) => {
          const label = <><span className={s.dot}>{i + 1}</span><span className={s.when}>{formatDay(at)}</span>
            <span className={s.name}>{i === 3 ? "Launch" : "Video " + (i + 1)}</span></>;
          return (
            <li key={at} className={i + 1 === v.n ? s.now : at <= now ? s.open : s.locked} aria-current={i + 1 === v.n ? "step" : undefined}>
              {at <= now && i + 1 !== v.n ? <a href={launchLink("/free/bible/" + (i + 1), search)}>{label}</a> : <div>{label}</div>}
            </li>
          );
        })}
      </ol>
      {sales && buy}
      <h1 className={s.h1}>{titles[v.n - 1]}</h1>
      {available ? (
        <div className={s.frame}>
          <div className={s.video}>
            <video controls playsInline preload="none" poster={media(n, "webp")} src={media(n, "mp4")} aria-label={titles[v.n - 1]}>
              <track kind="captions" srcLang="en" label="English" src={media(n, "vtt")} />
            </video>
          </div>
        </div>
      ) : (
        <div className={s.soon}>
          <b>{formatDay(dates[v.n - 1])}</b>
          <span>This video opens at {v.n < 4 ? "10 AM" : series.listed ? "11 AM" : "noon"} New York time.</span>
          <a href={launchLink("/free/bible/" + latest, search)}>Watch video {latest}</a>
        </div>
      )}
      {sales ? buy : !series.listed && now < series.early ? (
        <a className={s.early} href={launchLink("/free/bible/notify", search)}>
          <span>MIDI DRUMS BIBLE opens {formatDay(open)} at noon New York time. Get in at 11 AM.</span>
          <b>Get early access</b>
        </a>
      ) : <p className={s.schedule}>MIDI DRUMS BIBLE opens {formatDay(open)} at {series.listed ? "11 AM" : "noon"} New York time.</p>}
      <Countdown remaining={(sales ? series.close : open) - now} frozen={testNow() !== null} label={sales ? "Your invitation ends in" : "Your invitation opens in"} />
      {available && v.lines.length > 0 && <div className={s.lines}>{v.lines.map(line => <p key={line}>{line}</p>)}</div>}
      {available && <Comments video={v.n} ask={v.ask ?? "What did you think?"} quick={v.quick ?? []} initial={(comments ?? []) as Comment[]} />}
      {!sales && v.n === latest && (
        <section className={s.next}>
          <span className={s.nextWhen}>Next · {formatDay(dates[latest])}</span>
          <b>{titles[latest]}</b>
          <span className={s.nextHint}>Come back here or open your invitation from your account.</span>
        </section>
      )}
      <script dangerouslySetInnerHTML={{ __html: FREE_TRACKING_JS }} />
    </main>
  );
}
