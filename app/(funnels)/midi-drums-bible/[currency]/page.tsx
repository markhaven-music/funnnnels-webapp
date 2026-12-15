import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFunnel, resolveFunnel } from "@/lib/funnels";
import { CURRENCIES, type Currency, priceIn } from "@/lib/geo";
import { money } from "@/lib/launch";
import { fill } from "@/lib/words";
import { LAUNCH, testNow } from "@/app/free/bible/launch";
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
import p from "../premium.module.css";
import art from "../art.json";
import { SongPlayer, Tracks, type Track } from "../Tracks";
import { StyleWall, type WallStyle } from "../StyleWall";
import beats from "../oracle/beats.json";
import { VslFacade } from "../VslFacade";
import { black, title } from "../fonts";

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

// The pictures and sounds are the pack's own files (tools/bible_page_art.py → ../art.json, public/…/v2).
const STYLE_TRACKS: Track[] = art.styles.map((x) => ({ slug: x.slug, name: x.name, bpm: x.bpm, audio: `style-${x.slug}.mp3`, roll: `style-${x.slug}.svg` }));
const BONUS_TRACKS = (key: "exodus" | "revelation"): Track[] =>
  art.bonus[key].map((x) => ({ slug: x.slug, name: x.name, bpm: x.bpm, audio: `${x.slug}.mp3`, roll: `${x.slug}.svg` }));
// The brand's pictures (owner 2026-12-15, Higgsfield renders, originals in docs/brand-kit/bible-2026-12-15): one family
// of leather-bound boxes with the same gold-foil blackletter. Heights are for the 800px-wide file.
const V3 = "/funnels/midi-drums-bible/v3";
const BOXES = { bible: 1131, exodus: 1130, revelation: 1133, oracle: 1132, genesis: 1189, mystery: 1175, glass: 1292 } as const; // glass: for its 1000px file
type BoxName = keyof typeof BOXES;
const NOTIFY = "/free/bible/notify?utm_source=site&utm_medium=sales-page&utm_campaign=bible";

export default async function MidiDrumsBible({ params }: { params: Promise<{ currency: string }> }) {
  const { currency } = (await params) as { currency: Currency };
  if (!CURRENCIES.includes(currency)) notFound();
  const f = (await resolveFunnel(funnel.slug)) ?? getFunnel(funnel.slug)!;
  const price = priceIn(f.price, currency);
  const boxPrice = priceIn(funnel.bumps[0].price, currency);
  const gift = money(25, currency); // bonus #4, the gift card (owner 2026-12-15: "€25 sullo shop")
  // In dollars: "or pay monthly with Affirm" (Affirm and Klarna are tabs at checkout, USD only, funnel.ts payLater).
  const note = fill(currency === "usd" ? w.gate.noteUsd : w.gate.note, { price: money(price, currency) });
  const cta = <Cta label={w.gate.cta} note={note} href={funnel.checkout.orderPage} className={s.cta} />;
  const hero = heroVideo(); // video 4 from the list time on (funnel.ts vslOpen)
  const gate = <BuyGate early={LAUNCH.early} open={LAUNCH.open} testNow={testNow()} cta={cta} notifyHref={NOTIFY} w={w.gate} />;

  return (
    <main className={`${s.page} ${p.page} ${display.variable} ${title.variable} ${black.variable}`}>
      <script dangerouslySetInnerHTML={{ __html: PREVIEW_SCRIPT }} />
      <Tracking value={price} currency={currency} product={funnel.product} />
      <Beacon funnel={funnel.slug} page="landing" />
      <script dangerouslySetInnerHTML={{ __html: CARRY_SCRIPT }} />

      <header className={p.bar}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/funnels/drunk-swing-grooves/logo.webp" alt="GRIND STUDIO" width={180} height={21} />
        <nav>
          {w.nav.links.map(([label, to]) => (
            <a key={to} href={to}>
              {label}
            </a>
          ))}
        </nav>
        <a className={p.barBtn} href="#get">
          {w.nav.cta}
        </a>
      </header>

      <section className={p.hero}>
        <Light eager />
        <div className={s.narrow}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={p.lockup}
            src={`${V3}/logo-600.webp`}
            srcSet={`${V3}/logo-440.webp 440w, ${V3}/logo-600.webp 600w, ${V3}/logo-1000.webp 1000w`}
            sizes="(max-width: 580px) 74vw, 430px"
            alt="MIDI DRUMS BIBLE"
            width={600}
            height={438}
            fetchPriority="high"
          />
          <p className={p.pre}>{w.hero.pre}</p>
          <h1 className={p.big}>
            <Rich text={w.hero.title} />
          </h1>
          <p className={s.sub}>{w.hero.sub}</p>
          <VslFacade wistiaId={hero.wistiaId} title={hero.title} className={s.vsl} />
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
        <Stage />
      </section>

      <section className={p.block}>
        <div className={p.wide}>
          <ul className={p.numbers}>
            {w.numbers.map(([n, label]) => (
              <li key={label}>
                <b>{n}</b>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="hear" className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <h2 className={p.title}>
            <Rich text={w.hear.title} />
          </h2>
          <p className={p.lede}>{w.hear.sub}</p>
          <Tracks items={STYLE_TRACKS} />
          <p className={p.note}>{w.hear.note}</p>
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={`${s.narrow} ${b.letter} ${p.letterPage}`}>
          <h2 className={`${s.h2} ${p.plainTitle}`}>{w.letter.title}</h2>
          {w.letter.body.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <h2 className={p.title}>
            <Rich text={w.song.title} />
          </h2>
          <p className={p.lede}>{w.song.sub}</p>
          <SongPlayer audio="trap-1.mp3" roll="full-song.svg" form={art.full.form as [string, number][]} bars={art.full.bars} label={w.song.play} />
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <h2 className={p.title}>{w.parts.title}</h2>
          <p className={p.lede}>{w.parts.sub}</p>
          <ul className={p.parts}>
            {w.parts.items.map(([name, text]) => {
              const part = art.parts.find((x) => x.name === name);
              return (
                <li key={name}>
                  <div>
                    <h3>{name}</h3>
                    <p>{text}</p>
                    {part && <code>{part.file}</code>}
                  </div>
                  {part && (
                    <div className={p.partRoll}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/funnels/midi-drums-bible/v2/rolls/part-${part.slug}.svg`} alt={`${name}, ${part.bars} bars`} loading="lazy" decoding="async" width={640} height={92} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <h2 className={p.title}>{w.inside.title}</h2>
          <div className={p.trio}>
            {w.inside.items.map(([name, text]) => (
              <div key={name}>
                <Box name={name.toLowerCase() as BoxName} />
                <h3>{name}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <h2 className={p.title}>{w.styles.title}</h2>
          <p className={p.lede}>{w.styles.sub}</p>
          <StyleWall families={WALL} words={w.styles} />
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <div className={p.panel}>
            <div className={p.panelArt}>
              {/* an actual box, the stick beside it (owner 2026-12-15: "dovrebbe essere an actual box non l'usb"); the
                  ten numbered tiles looked like buttons ("sembrano dover essere cliccabili") and are gone. Renders. */}
              <div className={p.collector}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={p.collectorCase} src={`${V3}/collector-360.webp`} srcSet={`${V3}/collector-360.webp 360w, ${V3}/collector-640.webp 640w`} sizes="(max-width: 759px) 52vw, 280px" alt="The Collector Box" width={640} height={1017} loading="lazy" decoding="async" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={p.collectorUsb} src={`${V3}/usb-240.webp`} alt="The USB stick inside it" width={480} height={1350} loading="lazy" decoding="async" />
              </div>
              <p className={p.tenNote}>{w.box.ten}</p>
            </div>
            <div className={p.panelCopy}>
              <span className={p.tag}>{w.box.tag}</span>
              <h3 className={p.plainTitle}>
                <Rich text={w.box.title} />
              </h3>
              {w.box.body.map((x, i) => (
                <p key={i}>{x}</p>
              ))}
              <p className={b.boxPrice}>{fill(w.box.price, { price: money(boxPrice, currency) })}</p>
            </div>
          </div>
        </div>
      </section>

      <section id="bonuses" className={`${p.block} ${p.lazy} ${p.bonusBand}`}>
        <div className={p.wide}>
          <h2 className={p.title}>
            <Rich text={w.bonuses.title} />
          </h2>
          <p className={p.lede}>{w.bonuses.sub}</p>
          <div className={p.stack}>
            {w.bonuses.items.map(([n, name, what, text, link], i) => (
              <div key={n} className={p.panel}>
                <div className={p.panelArt}>
                  {name === "GIFT CARD" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={p.giftArt} src={`${V3}/gift-${currency}-480.webp`} srcSet={`${V3}/gift-${currency}-240.webp 240w, ${V3}/gift-${currency}-480.webp 480w`} sizes="(max-width: 759px) 70vw, 340px" alt={`${gift} gift card`} width={480} height={361} loading="lazy" decoding="async" />
                  ) : (
                    <Box name={name.toLowerCase() as BoxName} />
                  )}
                </div>
                <div className={p.panelCopy}>
                  <span className={p.tag}>{n}</span>
                  <h3>{name}</h3>
                  <p className={p.what}>{fill(what, { gift })}</p>
                  <p>{fill(text, { gift })}</p>
                  {i < 2 && (
                    <>
                      <p className={p.note} style={{ textAlign: "left", margin: "18px 0 0" }}>
                        {w.bonuses.hear}
                      </p>
                      <Tracks items={BONUS_TRACKS(i === 0 ? "exodus" : "revelation")} />
                    </>
                  )}
                  {link && (
                    <a className={p.link} href={link}>
                      {w.bonuses.oracle} →
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="get" className={`${p.block} ${p.lazy} ${p.offerBand}`}>
        <div className={p.mid}>
          <h2 className={p.title}>{w.offer.title}</h2>
        </div>
        <Stage />
        <div className={p.pile} aria-hidden>
          {STYLES.flatMap(([, list]) => list).map((x) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={x} src={`${V3}/styles/${slug(x)}-180.webp`} alt="" width={180} height={242} loading="lazy" decoding="async" />
          ))}
        </div>
        <div className={p.mid}>
          <ul className={p.get}>
            {w.offer.items.map(([name, text]) => (
              <li key={name}>
                <span className={p.thumbs}>
                  {(GET_ART[name] ?? ["box-glass-160"]).map((n) => {
                    const file = n === "gift" ? `gift-${currency}-240` : n;
                    const card = !file.startsWith("box");
                    // eslint-disable-next-line @next/next/no-img-element
                    return <img key={n} className={card ? p.cardThumb : undefined} src={`${V3}/${file}.webp`} alt="" width={card ? 240 : 160} height={card ? 204 : 226} loading="lazy" decoding="async" />;
                  })}
                </span>
                <span>
                  <b>{name}</b>
                  <span>{fill(text, { gift })}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className={p.price}>
            <small>{w.offer.today}</small>
            <b>{money(price, currency)}</b>
          </p>
          {gate}
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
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

      <section id="faq" className={`${p.block} ${p.lazy}`}>
        <div className={s.narrow}>
          <h2 className={p.title}>{w.faq.title}</h2>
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

      <section className={`${p.block} ${p.lazy} ${p.last}`}>
        <Light />
        <div className={s.narrow}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={p.lockup} src={`${V3}/logo-440.webp`} alt="" width={440} height={321} loading="lazy" decoding="async" />
          <h2 className={p.big}>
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

// "Everything you get": the box beside each line.
// The picture beside each line of "Everything you get". A launch bonus never goes without its picture (owner
// 2026-12-15): the bonuses' line shows all three boxes; the license and the guarantee are cards of the family.
const GET_ART: Record<string, string[]> = {
  GENESIS: ["box-genesis-160"],
  ORACLE: ["box-oracle-160"],
  MYSTERY: ["box-mystery-160"],
  "Over one million MIDI files": ["box-glass-160"],
  "4 launch bonuses": ["box-exodus-160", "box-revelation-160", "box-oracle-160", "gift"],
  "Commercial license": ["card-license-240"],
  "60-day quality guarantee": ["card-guarantee-240"],
};

const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The wall: each style with its place in ORACLE's index and the tempo of its 40 beats (oracle/beats.json).
const WALL = STYLES.map(([family, list]) => {
  const styles: WallStyle[] = list.map((name) => {
    const i = beats.styles.findIndex((x) => x.name === name);
    const bpm = beats.beats.filter((b) => b[0] === i).sort((a, c) => a[1] - c[1]).map((b) => b[2]);
    return { name, slug: slug(name), i, bpm };
  });
  return [family, styles] as const;
});

// The main box is glass and stands alone, bigger than everything (owner 2026-12-15: "si distingua ancora di più",
// "effetto trasparente vetro come cymatics"); the leather boxes line up at its feet.
function Stage() {
  return (
    <div className={p.stage}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={p.glass}
        src={`${V3}/box-glass-640.webp`}
        srcSet={`${V3}/box-glass-360.webp 360w, ${V3}/box-glass-640.webp 640w, ${V3}/box-glass-1000.webp 1000w`}
        sizes="(max-width: 759px) 80vw, 460px"
        alt="The MIDI DRUMS BIBLE"
        width={1000}
        height={BOXES.glass}
        loading="lazy"
        decoding="async"
      />
      <div className={p.family}>
        {(["genesis", "exodus", "mystery", "revelation", "oracle"] as BoxName[]).map((n) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={n} src={`${V3}/box-${n}-480.webp`} srcSet={`${V3}/box-${n}-160.webp 160w, ${V3}/box-${n}-480.webp 480w`} sizes="(max-width: 759px) 24vw, 210px" alt={n.toUpperCase()} width={800} height={BOXES[n]} loading="lazy" decoding="async" />
        ))}
      </div>
      {/* Cymatics lays cards among its boxes (owner 2026-12-15: "anche la card commercial license") */}
      <div className={p.cards}>
        {[
          ["license", "Commercial license: royalty-free, you keep 100%"],
          ["guarantee", "60-day quality guarantee"],
        ].map(([n, alt]) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={n} src={`${V3}/card-${n}-480.webp`} srcSet={`${V3}/card-${n}-240.webp 240w, ${V3}/card-${n}-480.webp 480w`} sizes="(max-width: 759px) 40vw, 270px" alt={alt} width={480} height={408} loading="lazy" decoding="async" />
        ))}
      </div>
    </div>
  );
}

// One box per style folder of the pack (owner 2026-12-15: "box per sottocartelle così l'utente vede un sacco di boxes").

function Box({ name, big }: { name: BoxName; big?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`${p.boxArt} ${big ? p.boxBig : ""}`}
      src={`${V3}/box-${name}-480.webp`}
      srcSet={`${V3}/box-${name}-480.webp 480w, ${V3}/box-${name}-800.webp 800w`}
      sizes={big ? "(max-width: 560px) 70vw, 380px" : "(max-width: 560px) 80vw, 340px"}
      alt={name === "bible" ? "The MIDI DRUMS BIBLE box" : `${name.toUpperCase()}, MIDI DRUMS BIBLE`}
      width={800}
      height={BOXES[name]}
      loading="lazy"
      decoding="async"
    />
  );
}

// The shaft of light behind the hero and the last call (decoration: empty alt).
function Light({ eager }: { eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={p.light}
      src={`${V3}/hero-bg-800.webp`}
      srcSet={`${V3}/hero-bg-800.webp 800w, ${V3}/hero-bg-1400.webp 1400w`}
      sizes="100vw"
      alt=""
      width={800}
      height={1072}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

function Tick() {
  return (
    <svg className={s.tick} viewBox="0 0 24 24" aria-hidden width="22" height="22">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
