import { sayBumps } from "@/lib/bumpText";
import { tickBoxes } from "@/lib/bumpPlaces";
import type { CSSProperties } from "react";
import { getFunnel, nextStep, resolveFunnel, upsellsOn, type Bump } from "@/lib/funnels";
import { SIGN, type Currency, priceIn } from "@/lib/geo";
import type { PersonalDeal } from "@/lib/personalDeals";
import { money } from "@/lib/launch";
import { restate } from "@/lib/restate";
import { fill } from "@/lib/words";
import { CheckoutWidget } from "../../../jazz-midi-pack/CheckoutWidget";
import { JazzBonusBanner, JazzBonusItem } from "../../../jazz-midi-pack/BonusClock";
import { FIVE_MIN_BONUS_ON, bonusScript, bonusTimeScript } from "../../../jazz-midi-pack/fiveMinBonus";
import { Shield } from "../../../jazz-midi-pack/sections";
import { Tracking } from "../../../top-hits-midi-bundle/Tracking";
import { Beacon } from "../../../Beacon";
import { display } from "../../../jazz-midi-pack/fonts";
import c from "../../../jazz-midi-pack/fiveMinBonus.module.css";
import s from "../../../jazz-midi-pack/jazz.module.css";
import { funnel } from "../../funnel";
import { FBB_LP } from "../../landingTest";
import { FBB_BONUS, FBB_BONUS_WORDS } from "../../fiveMinBonus";
import { FBB_POPUP } from "../../popupOffer";
import { BUMP_COPY, LANDING, ORDER as w } from "../../_v2/words";
import { BfDeal } from "@/app/(funnels)/_kit/BfClock";
import { sitewideOn } from "@/lib/blackFriday";
import { MEDIA_ORIGIN } from "@/lib/media";

// The order page, the Jazz order page's (../../../../jazz-midi-pack/order): red bar, the
// 5-minute bonus (the MIDI Drum Kit Expansions, ../../../fiveMinBonus.ts), the box and
// what's in the order beside the white two-step checkout (card / PayPal, tick boxes),
// the guarantee under it. Live at /famous-beats-bundle/order since 2026-11-10 ("Sì, passa alla v2").

const FALLBACK_COUNTRY: Record<Currency, string> = { eur: "IT", usd: "US", gbp: "GB", chf: "CH" };


// The tick boxes are the funnel map's "Prices & order bumps" list, in its order (lib/bumpPlaces.ts):
// TOP HITS first since 2026-11-19 (whoever ticks it skips the TOP HITS upsell, same id, fv_owned).
// The MIDI Drum Kit is a tick box too since 2026-11-19 ("aggiungi anche midi drum kit agli order bump"),
// already ticked when they said Yes to the landing's pop-up (../../popupOffer.ts). Left out: Emotional Keys (one of the six bonuses) and the Expansions (the
// 5-minute bonus, off). When the list can't be read, the code's add-ons in the code's order.

const BONUS_THUMBS: Record<string, string | null> = {
  "essential-drums": `${MEDIA_ORIGIN}/funnels/famous-beats-bundle/bonus-essential-360.webp`,
  "chord-pack": `${MEDIA_ORIGIN}/funnels/jazz-midi-pack/bonus-1-360.webp`,
  "emotional-keys": `${MEDIA_ORIGIN}/funnels/jazz-midi-pack/bonus-4-360.webp`,
  "drum-loops": `${MEDIA_ORIGIN}/funnels/jazz-midi-pack/bonus-5-360.webp`,
  bible: `${MEDIA_ORIGIN}/funnels/jazz-midi-pack/bonus-2-360.webp`,
  "anime-pack": `${MEDIA_ORIGIN}/funnels/jazz-midi-pack/bonus-3-360.webp`,
};

/** The order page; with `deal`, the personal price of lib/personalDeals.ts (its own link, ./[deal]). */
export async function OrderView({ currency, deal }: { currency: Currency; deal?: PersonalDeal }) {
  const f = (await resolveFunnel(funnel.slug)) ?? getFunnel(funnel.slug)!;
  const regular = priceIn(f.price, currency);
  // A personal price: its own amount, the regular one struck, its code as the order's variant.
  const amount = deal ? priceIn(deal.price, currency) : regular;
  const price = money(amount, currency);
  const t = (text: string) => fill(text, { price, c: SIGN[currency], email: funnel.support });

  const live = f.bumps ?? [];
  const code = funnel.bumps as readonly (Bump & { headline: string })[];
  const ownBumps = tickBoxes(funnel.slug, live.length ? live : code).flatMap((b) => {
    const id = b.id;
    const was = priceIn(code.find((x) => x.id === id)?.price, currency) ?? priceIn(b.price, currency);
    const copy = BUMP_COPY[id];
    const known = code.find((x) => x.id === id);
    return [
      {
        id: b.id,
        name: b.name,
        price: priceIn(b.price, currency),
        pitch: b.pitch,
        image: known?.image ?? b.image,
        ...(copy ? { headline: copy.headline, body: copy.body.map((p) => restate(p, was, priceIn(b.price, currency))) } : {}),
        ...(b.id === FBB_POPUP.item ? { popup: FBB_POPUP.key, tickBox: true } : {}),
      },
    ];
  });
  // The product's own words where dashboard → Products has some (lib/bumpText.ts).
  const bumps = await sayBumps(funnel.slug, ownBumps);
  // The add-on the 5-minute bonus gives (Products' price; the code's until it's there).
  const ex = FIVE_MIN_BONUS_ON ? (live.find((b) => b.id === FBB_BONUS.item) ?? code.find((b) => b.id === FBB_BONUS.item)) : undefined;
  const fiveMinBonus = ex ? { price: priceIn(ex.price, currency), cfg: FBB_BONUS, words: FBB_BONUS_WORDS } : undefined;

  return (
    <main className={`${s.page} ${s.jazz} ${s.orderMain} ${display.variable}`}>
      <Tracking value={amount} currency={currency} event={null} product={funnel.product} />
      <Beacon funnel={funnel.slug} page="order" abCookie={FBB_LP.cookie} />
      {/* Before anything paints: the normal page for a browser whose 5 minutes are over. */}
      {ex && <script dangerouslySetInnerHTML={{ __html: bonusScript(FBB_BONUS.endKey) }} />}
      <div className={s.bfbar}>
        {deal ? (
          <>
            <b>YOUR BLACK FRIDAY PRICE:</b> <s style={{ opacity: 0.75 }}>{money(regular, currency)}</s> <b>{price}</b>
          </>
        ) : sitewideOn("famous-beats-bundle") ? (
          <BfDeal currency={currency} regular={27} />
        ) : (
          <>
            <b>BLACK FRIDAY:</b> {w.bfbar}
          </>
        )}
      </div>
      <div className={s.topband}>
        <header className={`${s.wrap} ${s.topbar}`}>
          <span className={s.logo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${MEDIA_ORIGIN}/funnels/midi-drum-kit/logo.webp`} alt="GRIND STUDIO" width={360} height={42} />
          </span>
          <span className={s.tag}>
            <LockGlyph /> {w.secure}
          </span>
        </header>
      </div>
      {ex && <JazzBonusBanner w={FBB_BONUS_WORDS} cfg={FBB_BONUS} />}

      <section id="buy" className={`${s.sec} ${s.order} ${s.orderPage}`}>
        <div className={s.wrap}>
          <h1 className={s.srOnly}>{w.srTitle}</h1>
          <div className={s.orderGrid}>
            <div className={s.orderSummary}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${MEDIA_ORIGIN}/funnels/famous-beats-bundle/box3d-520.webp`}
                srcSet="/funnels/famous-beats-bundle/box3d-520.webp 520w, /funnels/famous-beats-bundle/box3d-900.webp 900w"
                sizes="(min-width: 1000px) 300px, 56vw"
                width={900}
                height={1110}
                alt="The Famous Beats Bundle box: 320 transcriptions, 32 packs, MIDI format"
                fetchPriority="high"
                style={{ display: "block", width: "min(300px, 56vw)", height: "auto", margin: "0 auto 8px", filter: "drop-shadow(0 24px 36px rgb(0 0 0 / 0.6))" }}
              />
              {ex && fiveMinBonus && (
                <div className={c.slot}>
                  <JazzBonusItem w={FBB_BONUS_WORDS} cfg={FBB_BONUS} price={money(fiveMinBonus.price, currency)} />
                  <script dangerouslySetInnerHTML={{ __html: bonusTimeScript(FBB_BONUS.endKey) }} />
                </div>
              )}
              <ul className={s.stack}>
                {w.stack.map((x) => (
                  <li key={x}>
                    <Tick />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
              <div className={s.bonusMini}>
                <p className={s.bonusMiniHead}>{w.bonusHead}</p>
                <ul>
                  {LANDING.bonuses.items.map((x) => (
                    <li key={x.id}>
                      {BONUS_THUMBS[x.id] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={BONUS_THUMBS[x.id]!} width={36} height={54} alt="" loading="lazy" />
                      ) : (
                        <span aria-hidden style={{ display: "grid", placeItems: "center", width: 36, height: 54, background: "#000", color: "#f5b800", fontSize: 10, fontWeight: 800, borderRadius: 2 }}>
                          MIDI
                        </span>
                      )}
                      <span>{x.name}</span>
                      <span className={s.bonusMiniValue}>
                        <s>{money(x.value, currency)}</s> Free
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className={s.totalMini}>
                <span />
                <span>
                  {w.today} <b>{price}</b>
                </span>
              </p>
              <p className={s.guaranteeMini}>
                <Shield /> {w.guarantee}
              </p>
            </div>
            <div className={s.orderForm}>
              <CheckoutWidget
                funnel={funnel.slug}
                abCookie={FBB_LP.cookie}
                product={funnel.product}
                tagline="320 drum transcriptions in 2,067 MIDI files + 6 bonuses"
                image={`${MEDIA_ORIGIN}/funnels/famous-beats-bundle/box3d-160.webp`}
                currency={currency}
                country={FALLBACK_COUNTRY[currency]}
                price={amount}
                {...(deal ? { was: regular, variant: deal.code } : {})}
                bump={null}
                bumps={bumps}
                thankYou={funnel.checkout.thankYou}
                afterOrder={nextStep(f, "en", null)}
                keepCard={upsellsOn(f)}
                publishableKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null}
                fiveMinBonus={fiveMinBonus}
                deferStripe
                secureRow={false}
                light
              />
              <ul className={s.proof} style={{ "--n": 3 } as CSSProperties}>
                {w.proof.map((p) => (
                  <li key={p}>
                    <Bold text={p} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className={`${s.sec} ${s.band}`}>
        <div className={s.wrap}>
          <div className={s.guarantee}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${MEDIA_ORIGIN}/funnels/midi-drum-kit/badge-quality-sm.webp`} alt="60-day quality guarantee" width={150} height={150} loading="lazy" decoding="async" />
            <div>
              <h2 className={s.h2}>{LANDING.guarantee.title}</h2>
              <p className={s.sub}>{t(LANDING.guarantee.text)}</p>
            </div>
          </div>
        </div>
      </section>

      <footer className={s.footer}>
        <p>
          © 2026 {funnel.brand} · <a href={funnel.legal.terms} rel="noopener">Terms</a> ·{" "}
          <a href={funnel.legal.privacy} rel="noopener">Privacy</a> ·{" "}
          <a href={funnel.legal.refund} rel="noopener">Refund policy</a> ·{" "}
          <a href={`mailto:${funnel.support}`}>{funnel.support}</a>
        </p>
      </footer>
    </main>
  );
}

function Bold({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p))}
    </>
  );
}

function Tick() {
  return (
    <svg className={s.tick} viewBox="0 0 20 20" width="18" height="18" aria-hidden>
      <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LockGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
      <path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z" fill="currentColor" />
    </svg>
  );
}
