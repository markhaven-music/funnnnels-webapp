import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFunnel, resolveFunnel } from "@/lib/funnels";
import { CURRENCIES, type Currency, priceIn } from "@/lib/geo";
import { money } from "@/lib/launch";
import { fill } from "@/lib/words";
import { LAUNCH } from "@/app/free/bible/launch";
import { Beacon } from "../../Beacon";
import { Cta } from "../../jazz-midi-pack/Cta";
import { display } from "../../jazz-midi-pack/fonts";
import { Tracking } from "../../top-hits-midi-bundle/Tracking";
import { Rich } from "../../drunk-swing-grooves/Rich";
import s from "../../drunk-swing-grooves/landing.module.css";
import { BuyGate } from "../BuyGate";
import { funnel, heroVideo } from "../funnel";
import { LANDING as w, STYLES } from "../words";
import b from "../bible.module.css";

// The MIDI DRUMS BIBLE sales page (the Cymatics "Launch Edition" page: the waiting-list body, the price
// block, the box for the first 10, "Can I buy it later?"). One prebuilt page per currency, refreshed every
// minute; what goes where the Buy button sits follows the launch clock in the browser (BuyGate.tsx), and the
// order page and the checkout APIs check the same rules on the server (lib/bibleGate.ts). Claims: ../BRIEF.md.

export const revalidate = 60;

export function generateStaticParams() {
  return CURRENCIES.map((currency) => ({ currency }));
}

export const metadata: Metadata = {
  title: "MIDI DRUMS BIBLE · GRIND STUDIO",
  // One address for search, whatever tags a link carries.
  alternates: { canonical: "https://m.thegrind.studio/midi-drums-bible" },
  description: "The biggest drum pack we ever made comes out on December 21. 48 drum styles, every beat a full song, part by part, in MIDI.",
  openGraph: {
    title: "MIDI DRUMS BIBLE: every beat you need, as a full song.",
    description: "48 drum styles, every beat a full song in MIDI. Comes out December 21.",
    type: "website",
    url: "https://m.thegrind.studio/midi-drums-bible",
    images: [{ url: "https://m.thegrind.studio/funnels/midi-drums-bible/share.jpg", width: 1200, height: 630 }],
  },
};

// The ad's tags travel to the order page (as on Drunk Swing Grooves).
const CARRY = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "campaign_id", "adset_id", "ad_id", "fbclid", "gclid"];
const CARRY_SCRIPT = `(function(){try{document.addEventListener('click',function(e){try{
var a=e.target&&e.target.closest&&e.target.closest('a[data-cta]');if(!a)return;
var u=new URL(a.getAttribute('href'),location.href);if(u.origin!==location.origin)return;
var q=new URLSearchParams(location.search),k=${JSON.stringify(CARRY)};
for(var i=0;i<k.length;i++){var x=q.get(k[i]);if(x&&!u.searchParams.has(k[i]))u.searchParams.set(k[i],x);}
if(q.get('preview')==='open')u.searchParams.set('preview','open');
a.setAttribute('href',u.pathname+u.search+u.hash);}catch(e){}},true);}catch(e){}})();`;
// ?preview=open is the owner's look at the open page: a preview, so nothing is tracked (lib/beacon.ts fv:preview).
const PREVIEW_SCRIPT = `try{if(/[?&]preview=open(?:&|$)/.test(location.search))sessionStorage.setItem('fv:preview','1')}catch(e){}`;

// Trap, beat 1 of the pack: its full-song form (mdk2.py, 72 bars) and the hook's first bar, 16 steps.
const FORM: [string, number][] = [["Intro", 4], ["Verse", 8], ["Verse", 8], ["Hook", 8], ["Verse", 8], ["Verse", 8], ["Hook", 8], ["Bridge", 8], ["Hook", 8], ["Outro", 4]];
const HOOK: [string, number[]][] = [
  ["Kick", [0, 12]],
  ["Snare", [8]],
  ["Clap", [8]],
  ["Closed hat", [0, 2, 4, 6, 8, 10, 12, 14]],
  ["Open hat", [4, 12]],
  ["808", [0, 12]],
];
const NOTIFY = "/free/bible/notify?utm_source=site&utm_medium=sales-page&utm_campaign=bible";

export default async function MidiDrumsBible({ params }: { params: Promise<{ currency: string }> }) {
  const { currency } = (await params) as { currency: Currency };
  if (!CURRENCIES.includes(currency)) notFound();
  const f = (await resolveFunnel(funnel.slug)) ?? getFunnel(funnel.slug)!;
  const price = priceIn(f.price, currency);
  const boxPrice = priceIn(funnel.bumps[0].price, currency);
  // In dollars: "or pay monthly with Affirm" (Affirm and Klarna are tabs at checkout, USD only, funnel.ts payLater).
  const note = fill(currency === "usd" ? w.gate.noteUsd : w.gate.note, { price: money(price, currency) });
  const cta = <Cta label={w.gate.cta} note={note} href={funnel.checkout.orderPage} className={s.cta} />;
  const hero = heroVideo(); // video 4 from the list time on (funnel.ts vslOpen)
  const gate = <BuyGate early={LAUNCH.early} open={LAUNCH.open} cta={cta} notifyHref={NOTIFY} w={w.gate} />;

  return (
    <main className={`${s.page} ${display.variable}`}>
      <script dangerouslySetInnerHTML={{ __html: PREVIEW_SCRIPT }} />
      <Tracking value={price} currency={currency} product={funnel.product} />
      <Beacon funnel={funnel.slug} page="landing" />
      <script dangerouslySetInnerHTML={{ __html: CARRY_SCRIPT }} />

      <section className={s.hero}>
        <div className={s.narrow}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.logo} src="/funnels/drunk-swing-grooves/logo.webp" alt="GRIND STUDIO" width={180} height={21} />
          <p className={b.pre}>{w.hero.pre}</p>
          <h1 className={s.h1}>
            <Rich text={w.hero.title} />
          </h1>
          <p className={s.sub}>{w.hero.sub}</p>
          <div className={s.vsl}>
            <iframe
              src={`https://fast.wistia.net/embed/iframe/${hero.wistiaId}?playerColor=f5b800&videoFoam=false`}
              title={hero.title}
              allow="autoplay; fullscreen"
              allowFullScreen
              loading="lazy"
            />
          </div>
          <ul className={s.bullets}>
            {w.bullets.map((x, i) => (
              <li key={i}>
                <Tick />
                <span>
                  <Rich text={x} />
                </span>
              </li>
            ))}
          </ul>
          {gate}
        </div>
      </section>

      <section className={`${s.section} ${s.lazy}`}>
        <div className={`${s.narrow} ${b.letter}`}>
          <h2 className={s.h2}>{w.letter.title}</h2>
          {w.letter.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </section>

      <section className={`${s.band} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={s.h2}>
            <Rich text={w.song.title} />
          </h2>
          <p className={s.lead}>{w.song.sub}</p>
          <div className={b.song} role="img" aria-label="Intro, verse, verse, hook, verse, verse, hook, bridge, hook, outro: 72 bars">
            {FORM.map(([name, bars], i) => (
              <span key={i} className={`${b.songPart} ${name === "Hook" ? b.songHook : name === "Bridge" ? b.songBridge : ""}`} style={{ flex: bars }}>
                {name === "Verse" ? "V" : name}
              </span>
            ))}
          </div>
          <div className={b.songBars}>
            <span>Bar 1</span>
            <span>Bar 72</span>
          </div>
          <p className={b.hookTitle}>{w.song.hook}</p>
          <div className={b.hook} role="img" aria-label="The hook's first bar on a 16-step grid">
            {HOOK.map(([name, on]) => (
              <div key={name} className={b.hookRow}>
                <span className={b.hookName}>{name}</span>
                <span className={b.hookSteps}>
                  {Array.from({ length: 16 }, (_, i) => (
                    <i key={i} className={on.includes(i) ? b.on : undefined} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${s.section} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={s.h2}>{w.parts.title}</h2>
          <ul className={b.parts}>
            {w.parts.items.map(([name, text]) => (
              <li key={name}>
                <b>{name}</b>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${s.band} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={s.h2}>{w.inside.title}</h2>
          <ul className={b.books}>
            {w.inside.items.map(([name, text]) => (
              <li key={name}>
                <b>{name}</b>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${s.section} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={s.h2}>{w.styles.title}</h2>
          <p className={s.lead}>{w.styles.sub}</p>
          {STYLES.map(([family, list]) => (
            <div key={family} className={b.family}>
              <h3>{family}</h3>
              <ul className={b.chips}>
                {list.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className={`${s.band} ${s.lazy}`}>
        <div className={s.panel}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={b.boxImg} src="/funnels/midi-drums-bible/box.svg" alt="The MIDI DRUMS BIBLE Collector Box with its USB stick" width={400} height={400} loading="lazy" decoding="async" />
          <div className={s.panelCopy}>
            <h2 className={s.h2}>
              <Rich text={w.box.title} />
            </h2>
            {w.box.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <p className={b.boxPrice}>{fill(w.box.price, { price: money(boxPrice, currency) })}</p>
          </div>
        </div>
      </section>

      <section className={`${s.section} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={s.h2}>
            <Rich text={w.bonuses.title} />
          </h2>
          <p className={s.lead}>{w.bonuses.sub}</p>
          <ul className={b.bonuses}>
            {w.bonuses.items.map(([n, name, text, value, link]) => (
              <li key={n}>
                <small>{n}</small>
                <b>{link ? <a href={link}>{name}</a> : name}</b>
                <span>{text}</span>
                {value && <em>{fill(w.bonuses.value, { price: value })}</em>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${s.band} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={`${s.h2} ${s.center}`}>{w.offer.title}</h2>
          <ul className={b.offer}>
            {w.offer.items.map(([name, text]) => (
              <li key={name}>
                <Tick />
                <span>
                  <b>{name}</b>
                  <span>{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className={s.today}>
            <span>{w.offer.today}</span> <b>{money(price, currency)}</b>
          </p>
          {gate}
        </div>
      </section>

      <section className={`${s.section} ${s.lazy}`}>
        <div className={s.narrow}>
          <div className={s.promise}>
            <div className={s.sealRow}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/funnels/midi-drum-kit/badge-quality-sm.webp" alt="60-day quality guarantee" width={172} height={172} loading="lazy" decoding="async" />
              <div>
                <h2 className={s.h3}>{w.guarantee.title}</h2>
                <p>{fill(w.guarantee.text, { email: funnel.support })}</p>
              </div>
            </div>
            <div>
              <h2 className={s.h3}>{w.license.title}</h2>
              <p>{w.license.text}</p>
            </div>
          </div>
        </div>
      </section>

      <section className={`${s.band} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={s.h2}>{w.faq.title}</h2>
          <div className={s.faq}>
            {w.faq.items.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={`${s.final} ${s.lazy}`}>
        <div className={s.narrow}>
          <h2 className={s.h1}>
            <Rich text={w.final.title} />
          </h2>
          {gate}
        </div>
      </section>

      <footer className={s.footer}>
        © 2026 {funnel.brand} · <a href={funnel.legal.terms}>Terms</a> · <a href={funnel.legal.privacy}>Privacy</a> ·{" "}
        <a href={funnel.legal.refund}>Refund policy</a> · <a href={`mailto:${funnel.support}`}>{funnel.support}</a>
      </footer>
    </main>
  );
}

function Tick() {
  return (
    <svg className={s.tick} viewBox="0 0 24 24" aria-hidden width="22" height="22">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
