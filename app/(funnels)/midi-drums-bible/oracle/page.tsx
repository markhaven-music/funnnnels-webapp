import type { Metadata } from "next";
import { ACCOUNT_URL } from "@/lib/account";
import { display } from "../../jazz-midi-pack/fonts";
import { admit } from "./access";
import { Oracle } from "./Oracle";
import { ORACLE as w } from "./words";
import s from "./oracle.module.css";

// ORACLE, bonus #3 of the MIDI DRUMS BIBLE: the speed and the feeling of your song in, the right beats of the
// pack out, to hear, drag onto a track or download. Buyers only (./access.ts); how it works: ./README.md.

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: w.title,
  robots: { index: false, follow: false },
};

export default async function OraclePage({ searchParams }: { searchParams: Promise<{ order?: string; preview?: string }> }) {
  const { order, preview } = await searchParams;
  const pass = await admit(order, preview).catch((err) => {
    console.error("oracle: admit failed", err);
    return null;
  });

  return (
    <main className={`${s.page} ${display.variable}`}>
      <header className={s.head}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.logo} src="/funnels/drunk-swing-grooves/logo.webp" alt="GRIND STUDIO" width={180} height={21} />
        <p className={s.word}>ORACLE</p>
      </header>
      {pass ? (
        <>
          <section className={s.hero}>
            <h1 className={s.h1}>
              {w.h1.map((line, i) => (
                <span key={line} className={i === 1 ? s.y : undefined}>
                  {line}
                </span>
              ))}
            </h1>
            <p className={s.sub}>{w.sub}</p>
            {pass && preview && <p className={s.previewNote}>{w.preview}</p>}
          </section>
          <Oracle pass={pass} words={w.app} />
        </>
      ) : (
        <section className={s.hero}>
          <h1 className={s.h1}>{w.locked.h1}</h1>
          <p className={s.sub}>{w.locked.lead}</p>
          <p className={s.lockedBtns}>
            <a className={s.btn} href={ACCOUNT_URL}>
              {w.locked.account}
            </a>
            <a className={s.ghost} href="/midi-drums-bible">
              {w.locked.pack}
            </a>
          </p>
        </section>
      )}
    </main>
  );
}
