import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFunnel, resolveFunnel } from "@/lib/funnels";
import { CURRENCIES, type Currency, type PriceList, listOf, priceIn } from "@/lib/geo";
import { GIFT_CENTS } from "@/lib/giftMath";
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
import { funnel } from "../funnel";
import { LANDING as w, STYLES, BONUSES } from "../words";
import b from "../bible.module.css";
import p from "../premium.module.css";
import art from "../art.json";
import { bonusSet, cardSet, glassSet, wordmarkSet } from "../artwork";
import { Parts, SongPlayer, Tracks, type Track } from "../Tracks";
import { OraclePreview } from "../OraclePreview";
import { SoundComparison } from "../SoundComparison";
import { StyleWall, type WallStyle } from "../StyleWall";
import beats from "../oracle/beats.json";
import { black, title } from "../fonts";

// The MIDI DRUMS BIBLE sales page (the Cymatics "Launch Edition" page: the waiting-list body, the price
// block, "Can I buy it later?"). One prebuilt page per currency, refreshed every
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
  description: "MIDI DRUMS BIBLE · December 21–27. 48 drum styles, every beat a full song, part by part, in MIDI.",
  openGraph: {
    title: "MIDI DRUMS BIBLE: every beat you need, as a full song.",
    description: "48 drum styles, every beat a full song in MIDI. Launch week · December 21–27.",
    type: "website",
    url: "https://m.thegrind.studio/midi-drums-bible",
    images: [{ url: "https://m.thegrind.studio/funnels/midi-drums-bible/share.jpg", width: 1200, height: 630 }],
  },
};

// The ad's tags travel to the order page (as on Drunk Swing Grooves).
const CARRY = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "campaign_id", "adset_id", "ad_id", "fbclid", "gclid"];
const CARRY_SCRIPT = `(function(){try{document.addEventListener('click',function(e){try{
var a=e.target&&e.target.closest&&e.target.closest('a[data-cta],a[data-notify]');if(!a)return;
var u=new URL(a.getAttribute('href'),location.href);if(u.origin!==location.origin)return;
var q=new URLSearchParams(location.search),k=${JSON.stringify(CARRY)};
for(var i=0;i<k.length;i++){var x=q.get(k[i]);if(x)u.searchParams.set(k[i],x);}
if(q.get('preview')==='open')u.searchParams.set('preview','open');
a.setAttribute('href',u.pathname+u.search+u.hash);
if(a.hasAttribute('data-cta')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&window.__fvTap)window.__fvTap('cta',[].indexOf.call(document.querySelectorAll('a[data-cta]'),a)+1);}catch(e){}},true);}catch(e){}})();`;
// ?preview=open is the owner's look at the open page: a preview, so nothing is tracked (lib/beacon.ts fv:preview).
const PREVIEW_SCRIPT = `try{if(/[?&]preview=open(?:&|$)/.test(location.search))sessionStorage.setItem('fv:preview','1')}catch(e){}`;

// The pictures and sounds are the pack's own files (tools/bible_page_art.py → ../art.json, public/…/v2).
const STYLE_TRACKS: Track[] = art.styles.map((x) => ({ slug: x.slug, name: x.name, bpm: x.bpm, audio: `style-${x.slug}.mp3`, roll: `style-${x.slug}.svg` }));
// Trap leads (owner 2026-12-15: most people make trap): beat 1 and three more trap beats, then the nine other styles.
const TRAP_TRACKS: Track[] = [
  ...STYLE_TRACKS.filter((x) => x.slug === "trap").map((x) => ({ ...x, name: "Trap, beat 1" })),
  ...art.trap.map((x) => ({ slug: x.slug, name: x.name, bpm: x.bpm, audio: `style-${x.slug}.mp3`, roll: `style-${x.slug}.svg` })),
];
const OTHER_TRACKS = STYLE_TRACKS.filter((x) => x.slug !== "trap");
const BONUS_TRACKS = (key: "exodus" | "revelation"): Track[] =>
  art.bonus[key].map((x) => ({ slug: x.slug, name: x.name, bpm: x.bpm, audio: `${x.slug}.mp3`, roll: `${x.slug}.svg` }));
// The brand's pictures (owner 2026-12-15, Higgsfield renders, originals on the T7: 02. All products/18. MIDI Drum Kit Vol.2/Brand 2026-12-15): one family
// of leather-bound boxes with the same gold-foil blackletter. Heights are for the 800px-wide file.
const V3 = "/funnels/midi-drums-bible/v3";
const BOXES = { swing: 1200, psalms: 1200, bible: 1131, exodus: 1130, revelation: 1133, oracle: 1132, genesis: 1189, mystery: 1175, glass: 1292 } as const; // glass: for its 1000px file
type BoxName = keyof typeof BOXES;
const NOTIFY = "/free/bible/notify?utm_source=site&utm_medium=sales-page&utm_campaign=bible";

export default async function MidiDrumsBible({ params }: { params: Promise<{ currency: string }> }) {
  const { currency } = (await params) as { currency: Currency };
  if (!CURRENCIES.includes(currency)) notFound();
  const f = (await resolveFunnel(funnel.slug)) ?? getFunnel(funnel.slug)!;
  const price = priceIn(f.price, currency);
  const shop = listOf(currency);
  const gift = money(GIFT_CENTS / 100, shop);
  // The value stack: the stated value of each line (funnel.ts `regular`, `values`), and their sum.
  const worth: Record<string, number> = {
    glass: priceIn(funnel.regular, currency),
    psalms: priceIn(funnel.values.psalms, currency),
    swing: priceIn(funnel.values.swing, currency),
    oracle: priceIn(funnel.values.oracle, currency),
    exodus: priceIn(funnel.values.exodus, currency),
    revelation: priceIn(funnel.values.revelation, currency),
    gift: GIFT_CENTS / 100,
  };
  const total = Object.values(worth).reduce((n, x) => n + x, 0);
  // In dollars: "or pay monthly with Affirm" (Affirm and Klarna are tabs at checkout, USD only, funnel.ts payLater).
  const note = fill(currency === "usd" ? w.gate.noteUsd : w.gate.note, { price: money(price, currency) });
  const cta = <Cta label={w.gate.cta} note={note} href={funnel.checkout.orderPage} className={s.cta} />;
  const timing = { early: LAUNCH.early, open: LAUNCH.open, close: LAUNCH.close, testNow: testNow(), notifyHref: NOTIFY, w: w.gate };
  const gate = <BuyGate {...timing} cta={cta} />;
  // With the countdown to the close: the first button, the offer's and the last one.
  const gateClock = <BuyGate {...timing} clock cta={cta} />;

  return (
    <main className={`${s.page} ${p.page} ${display.variable} ${title.variable} ${black.variable}`}>
      <script dangerouslySetInnerHTML={{ __html: PREVIEW_SCRIPT }} />
      <Tracking value={price} currency={currency} product={funnel.product} />
      <Beacon funnel={funnel.slug} page="landing" noAvailability />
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
        <BuyGate compact {...timing}
          cta={
            <div className={p.barOrder}>
              <span className={p.barPrice}>{money(price, currency)}</span>
              <a className={p.barBtn} href={funnel.checkout.orderPage} data-cta>{w.gate.cta}</a>
            </div>
          }
        />
      </header>

      <section className={p.hero}>
        <Light eager />
        <div className={`${s.narrow} ${p.introCopy}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={p.lockup}
            src={`${V3}/logo-600.webp`}
            srcSet={wordmarkSet}
            sizes="(max-width: 375px) 44vw, (max-width: 759px) 165px, (max-width: 949px) 270px, 212px"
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
          <div className={p.firstAction} id="buy">
            <Tracks items={[{ slug: "first-listen", name: "Verse to hook", bpm: 154,
              meta: "Trap 01 · 154 BPM", audio: "paired-hook.mp3", roll: "paired-hook.svg" }]} play="Preview" />
            {gateClock}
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
        </div>
        <Stage shop={shop} gift={gift} />
      </section>

      <section id="hear" className={[p.block, p.lazy].join(" ")}>
        <div className={p.wide}>
          <h2 className={p.title}><Rich text={w.session.title} /></h2>
          <p className={p.lede}>{w.session.sub}</p>
          <SoundComparison kind="trap" />
          <p className={p.caption}>{w.session.note}</p>
          <small className={p.credit}>Piano by Alexander Holm · Salamander Grand Piano · CC BY 3.0 · Sampled and re-pitched.</small>
          <details className={p.explore}>
            <summary>{w.song.title}</summary>
            <p className={p.lede}>{w.song.sub}</p>
            <SongPlayer audio="trap-1.mp3" roll="full-song.svg" form={art.full.form as [string, number][]} bars={art.full.bars} label={w.song.play} />
          </details>
        </div>
      </section>

      <section id="oracle" className={[p.block, p.lazy].join(" ")}>
        <div className={p.mid}>
          <h2 className={p.title}><Rich text={w.session.finder} /></h2>
          <p className={p.lede}>{w.session.try}</p>
          <OraclePreview />
          <div className={p.finderAction}>{gate}</div>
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

      <section id="examples" className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <h2 className={p.title}>
            <Rich text={w.hear.title} />
          </h2>
          <p className={p.lede}>{w.hear.sub}</p>
          <h3 className={p.tracksHead}>{w.hear.trap}</h3>
          <Tracks items={TRAP_TRACKS} lead />
          <details className={p.explore}>
            <summary>{w.hear.more}</summary>
            <Tracks items={OTHER_TRACKS} />
          </details>
          <p className={p.note}>{w.hear.note}</p>
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={p.wide}>
          <h2 className={p.title}>{w.parts.title}</h2>
          <p className={p.lede}>{w.parts.sub}</p>
          <details className={p.explore}>
            <summary>Play the nine individual parts</summary>
          <Parts
            bpm={art.full.bpm}
            items={w.parts.items.flatMap(([name, text]) => {
              const part = art.parts.find((x) => x.name === name);
              return part ? [{ name, text, file: part.file, slug: part.slug, bars: part.bars, audio: part.audio }] : [];
            })}
          />
          </details>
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
          <details className={p.explore}>
            <summary>Browse all 48 styles</summary>
            <StyleWall families={WALL} words={w.styles} />
          </details>
        </div>
      </section>

      {/* The Collector Box is not on this page: it is sold on the order page only, as its add-on (owner 2026-12-15:
          "the collector box is only on the order bump page"). */}

      <section id="bonuses" className={`${p.block} ${p.bonusBand}`}>
        <div className={p.wide}>
          <h2 className={p.title}>
            <Rich text={w.bonuses.title} />
          </h2>
          <p className={p.lede}>{w.bonuses.sub}</p>
          <div className={p.edition}>
            {BONUSES.map(({id, name, headline, kind, text}) => (
              <article id={id === "oracle" ? "oracle-bonus" : id} key={id} className={p.volume} data-bonus={id}>
                <div className={p.cover}>
                  {id === "gift" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={p.giftArt} src={`${V3}/gift-${shop}-480.webp`} alt="" width={480} height={361} loading="lazy" decoding="async" />
                  ) : id === "swing" ? <span className={p.midiSleeve}><Box name="swing" /></span> : <Box name={id} />}
                </div>
                <div className={p.spine}>
                  <span>{kind}</span>
                  <h3>{fill(name, {gift})}</h3>
                  <strong>{headline}</strong>
                  <p>{id === "gift" && shop !== currency && "The shop checks out in euros. "}{fill(text, {gift})}</p>
                </div>
                {id === "oracle" && <a className={p.returnDemo} href="#oracle">Try ORACLE ↑</a>}
                {id === "swing" && <SoundComparison kind="swing" />}
                {id === "psalms" && <a className={p.returnDemo} href="#hear">Hear it with the drums ↑</a>}
                {id === "psalms" && <div className={p.samples}>
                  <Tracks items={["Verse", "Hook", "Bridge"].map(part => ({
                    slug: part, name: part, bpm: 154, meta: "C minor · 154 bpm", audio: "psalms-" + part.toLowerCase() + ".mp3",
                    roll: "psalms-" + part.toLowerCase() + ".svg",
                  }))} />
                  <small>Trap 01 · Each piano part is eight bars. Salamander Grand Piano by Alexander Holm, CC BY 3.0.</small>
                </div>}
                {(id === "exodus" || id === "revelation") && (
                  <details className={p.studioScreen}>
                    <summary>Hear three beats from {name}</summary>
                    <div className={p.samples}><Tracks items={BONUS_TRACKS(id)} /></div>
                  </details>
                )}
                {id === "oracle" && <OracleScreen />}
              </article>
            ))}
          </div>
          {gate}
        </div>
      </section>

      <section id="get" className={`${p.block} ${p.offerBand}`}>
        <div className={p.mid}>
          <h2 className={p.title}>{w.offer.title}</h2>
        </div>
        <div className={p.offerLayout}>
          <ul className={p.get}>
            {w.offer.items.map(([name, text, key]) => (
              <li key={name}>
                <span className={p.thumbs} data-art={key}>
                  {[key === "gift" ? "gift" : ["license", "guarantee"].includes(key) ? "card-" + key + "-240" : "box-" + key + "-160"].map((n) => {
                    const file = n === "gift" ? `gift-${shop}-240` : n;
                    const card = !file.startsWith("box");
                    // eslint-disable-next-line @next/next/no-img-element
                    return <img key={n} className={card ? p.cardThumb : undefined} src={`${V3}/${file}.webp`} alt="" width={card ? 240 : 160} height={card ? 204 : 226} loading="lazy" decoding="async" />;
                  })}
                </span>
                <span>
                  <b>{fill(name, { gift })}</b>
                  <span>{fill(text, { gift })}</span>
                </span>
                {/* its stated value: the pack's plain, a bonus struck and free */}
                <em className={p.val}>
                  {key === "glass" ? (
                    money(worth.glass, currency)
                  ) : worth[key] ? (
                    <>
                      <s>{key === "gift" ? gift : money(worth[key], currency)}</s>
                      <i>{w.offer.free}</i>
                    </>
                  ) : (
                    <i>{w.offer.included}</i>
                  )}
                </em>
              </li>
            ))}
          </ul>
          <div className={p.offerAction}>
            <BuyGate {...timing} clock cta={
              <>
                <p className={p.total}>
                  <span>{w.offer.total}</span>
                  <s>{money(total, currency)}</s>
                </p>
                <p className={p.price}>
                  <small>{w.offer.today}</small>
                  <b>{money(price, currency)}</b>
                </p>
                <p className={p.save}>{fill(w.offer.save, { save: money(total - price, currency) })}</p>
                {cta}
              </>
            } />
          </div>
        </div>
      </section>

      <section className={`${p.block} ${p.lazy}`}>
        <div className={s.narrow}>
          <div className={s.promise}>
            <div className={`${s.sealRow} ${p.seal}`}>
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
        <div className={`${s.narrow} ${p.introCopy}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={p.lockup} src={`${V3}/logo-440.webp`} srcSet={wordmarkSet} sizes="(max-width: 535px) 56vw, 300px" alt="" width={440} height={321} loading="lazy" decoding="async" />
          <h2 className={p.big}>
            <Rich text={w.final.title} />
          </h2>
          {gateClock}
        </div>
      </section>

      <footer className={s.footer}>
        © 2026 {funnel.brand} · <a href={funnel.legal.terms}>Terms</a> · <a href={funnel.legal.privacy}>Privacy</a> ·{" "}
        <a href={funnel.legal.refund}>Refund policy</a> · <a href={`mailto:${funnel.support}`}>{funnel.support}</a>
      </footer>
    </main>
  );
}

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

// The only browser tool in this edition. The full mobile capture loads on demand.
function OracleScreen() {
  const id = "oracle";
  const label = "ORACLE · Search result";
  const alt = "Trap beat 01 at 154 BPM. Download the full song or just the intro, verse, hook, bridge or outro.";
  const dialog = "screen-oracle";
  const file = V3 + "/studio-oracle";
  const [width, height] = [1520, 1072];
  const large = file + ".webp", small = file + "-760.webp";
  return (
    <div className={p.screen} data-screen={id}>
      <button type="button" className={p.view} popoverTarget={dialog} aria-describedby={`${dialog}-description`} aria-haspopup="dialog">
        <span className={p.screenHead}>
          <strong>{label}</strong>
          <span className={p.zoom}>
            Zoom
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
            </svg>
          </span>
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={large} srcSet={`${small} 760w, ${large} ${width}w`} sizes="(max-width: 640px) 84vw, (max-width: 1130px) 80vw, 890px"
          width={width} height={height} loading="lazy" decoding="async" alt="" />
      </button>
      <span id={`${dialog}-description`} hidden>{alt}</span>
      <div id={dialog} className={p.viewer} role="dialog" aria-label={label} popover="auto">
        <div className={p.screenHead}>
          <strong>{label}</strong>
          <button type="button" popoverTarget={dialog} popoverTargetAction="hide" aria-label="Close screenshot">
            <svg width="21" height="21" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="m4 4 12 12M4 16 16 4" />
            </svg>
          </button>
        </div>
        <div className={p.viewport} tabIndex={0} role="region" aria-label={label}>
          <picture>
            <source media="(max-width: 640px)" width={708} height={1072} srcSet={file + "-mobile.webp"} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={large} width={width} height={height} loading="lazy" decoding="async" alt={alt} />
          </picture>
        </div>
      </div>
    </div>
  );
}

// The main box is glass and stands alone, bigger than everything (owner 2026-12-15: "si distingua ancora di più",
// "effetto trasparente vetro come cymatics"); the leather boxes line up at its feet.
// Center to edges, following the fan of covers in premium.module.css.
const familySize = [
  "(max-width: 759px) 25vw, (max-width: 949px) 175px, (max-width: 1280px) 12vw, 139px",
  "(max-width: 759px) 22vw, (max-width: 949px) 155px, (max-width: 1280px) 10vw, 118px",
  "(max-width: 759px) 19vw, (max-width: 949px) 136px, (max-width: 1280px) 9vw, 105px",
];

function Stage({ shop, gift }: { shop: PriceList; gift: string }) {
  return (
    <div className={p.stage}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={p.glass}
        src={V3 + "/box-glass-640.webp?v=2"}
        srcSet={glassSet}
        sizes="(max-width: 759px) 65vw, (max-width: 949px) 460px, (max-width: 1280px) 28vw, 352px"
        alt="The MIDI DRUMS BIBLE"
        width={1000}
        height={BOXES.glass}
        loading="lazy"
        decoding="async"
      />
      <div className={p.family} aria-hidden="true">
        {(["exodus", "psalms", "oracle", "swing", "revelation"] as const).map((n, i) => (
          <span key={n} className={n === "swing" ? p.midiSleeve : undefined} style={{ zIndex: 4 - Math.abs(i - 2) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${V3}/box-${n}-160.webp`} srcSet={bonusSet(n)}
              sizes={familySize[Math.abs(i - 2)]} alt="" width={800} height={BOXES[n]} loading="lazy"
              decoding="async" />
          </span>
        ))}
      </div>
      <div className={p.cards}>
        {[
          ["card-license", "Commercial license included"],
          ["gift-" + shop, gift + " gift card"],
          ["card-guarantee", "60-day quality guarantee"],
        ].map(([n, alt], i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={n} src={`${V3}/${n}-240.webp`} srcSet={cardSet(n)}
            sizes={i === 1
              ? "(max-width: 759px) 33vw, (max-width: 949px) 238px, (max-width: 1280px) 15vw, 187px"
              : "(max-width: 759px) 28vw, (max-width: 949px) 203px, (max-width: 1280px) 13vw, 160px"} alt={alt} width={480} height={i === 1 ? 361 : 408} loading="lazy" decoding="async" />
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
      sizes={big ? "(max-width: 560px) 70vw, 380px" : "(max-width: 640px) 130px, 260px"}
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
      fetchPriority={eager ? "high" : "auto"}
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
