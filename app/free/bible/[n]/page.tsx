import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { poppins } from "@/app/shop/fonts";
import { supabase } from "@/lib/supabase";
import { LAUNCH, launchLink, launchNow, testNow } from "../launch";
import Comments, { type Comment } from "./Comments";
import RefreshAt from "../RefreshAt";
import Countdown from "./Countdown";
import { VIDEOS, videos } from "./videos";
import s from "./bible.module.css";
import { FREE_TRACKING_JS } from "../../tracking";

// m.thegrind.studio/free/bible/<n>: the free launch videos of MIDI DRUMS BIBLE
// (the Astro site already forwards /free/* here). The four videos run along the
// top as a timeline (user, 11-27: "put time line on top", "make the page LOOK GOOD").
// A video shows once it has a Wistia id; before that the page says when it comes out.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const { n } = await params;
  const v = VIDEOS.find((x) => String(x.n) === n);
  return { title: v ? `Video ${v.n}: ${v.title} · Grind Studio` : "Grind Studio", robots: { index: false } };
}

export default async function Page({ params, searchParams }: { params: Promise<{ n: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { n } = await params;
  const now = launchNow();
  const list = videos(now);
  const waiting = now < Date.parse(LAUNCH.early);
  const closed = now >= Date.parse(LAUNCH.close);
  const sales = !waiting && !closed;
  const search = await searchParams;
  const nextChange = [LAUNCH.early, LAUNCH.open, LAUNCH.close].map(Date.parse).find((t) => t > now);
  const buy = (
    <a className={s.early} href={launchLink("/midi-drums-bible", search)}>
      <span>{now < Date.parse(LAUNCH.open) ? "On the list? Enter your email to get in now." : "48 drum styles. Full songs in MIDI."}</span>
      <b>Get the MIDI DRUMS BIBLE</b>
    </a>
  );
  const v = list.find((x) => String(x.n) === n);
  if (!v) notFound();
  const next = list.find((x) => x.n === v.n + 1);
  const { data: comments } = v.wistiaId
    ? await supabase().from("bible_comments").select("id, name, body, created_at").eq("video", v.n).eq("hidden", false).order("created_at", { ascending: false }).limit(200)
    : { data: null };
  return (
    <main className={`${s.page} ${poppins.variable}`}>
      <div className={s.glow} aria-hidden />
      <img className={s.logo} src="/funnels/shop/logo.webp" alt="Grind Studio" width={300} height={35} fetchPriority="high" />

      {nextChange && testNow() === null && <RefreshAt delay={nextChange - now} />}
      <ol className={s.timeline}>
        {list.map((x) => {
          const state = x.n === v.n ? s.now : x.wistiaId ? s.open : s.locked;
          const inner = (
            <>
              <span className={s.dot}>{x.wistiaId || x.n === v.n ? x.n : "🔒"}</span>
              <span className={s.when}>{x.out}</span>
              <span className={s.name}>{x.n === 4 ? "The pack comes out" : `Video ${x.n}`}</span>
            </>
          );
          return (
            <li key={x.n} className={state}>
              {x.wistiaId && x.n !== v.n ? <a href={launchLink(`/free/bible/${x.n}`, search)}>{inner}</a> : <div>{inner}</div>}
            </li>
          );
        })}
      </ol>

      {waiting ? (
        <>
          <a className={s.early} href={launchLink("/free/bible/notify", search)}>
            <span>December 21. Get the link by email an hour before everyone else.</span>
            <b>Get early access</b>
          </a>
          <Countdown to={LAUNCH.open} label="The pack comes out in" />
        </>
      ) : closed ? <p className={s.foot}>The launch week is over. The MIDI DRUMS BIBLE is off sale.</p> : buy}
      <h1 className={s.h1}>{v.title}</h1>

      {v.wistiaId ? (
        <div className={s.frame}>
          <div className={s.video}>
            <iframe
              src={`https://fast.wistia.net/embed/iframe/${v.wistiaId}?playerColor=fc4200&videoFoam=false`}
              title={v.title}
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          </div>
        </div>
      ) : (
        <div className={s.soon}>
          <b>{v.out}</b>
          <span>This video comes out on {v.out}. Watch your inbox.</span>
        </div>
      )}

      {sales && v.wistiaId && buy}

      {v.lines.length > 0 && (
        <div className={s.lines}>
          {v.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      )}

      {v.homework && (
        <section className={s.homework}>
          <h2 className={s.h2}>Your homework</h2>
          <ol>
            {v.homework.map((h, i) => (
              <li key={h}>
                <span>{i + 1}</span>
                {h}
              </li>
            ))}
          </ol>
        </section>
      )}

      {v.wistiaId && <Comments video={v.n} ask={v.ask ?? "What did you think? Tell me below."} quick={v.quick ?? []} initial={(comments ?? []) as Comment[]} />}

      {waiting && next && !next.wistiaId && (
        <section className={s.next}>
          <span className={s.nextWhen}>Next · {next.out}</span>
          <b>{next.n === 4 ? "The pack comes out" : `Video ${next.n}: ${next.title}`}</b>
          <span className={s.nextHint}>We email you the moment it is out.</span>
        </section>
      )}

      <script dangerouslySetInnerHTML={{ __html: FREE_TRACKING_JS }} />
    </main>
  );
}
