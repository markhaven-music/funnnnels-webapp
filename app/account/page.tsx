import { BibleInvite } from "@/app/(funnels)/BibleInvite";
import type { Metadata } from "next";
import poppins from "@/app/_fonts/poppins-400-500-600-700-800.module.css";
import { cookies } from "next/headers";
import { SESSION_COOKIE, purchasesOf, readSession, type Lang } from "@/lib/account";
import { SIGN, isCurrency, listOf } from "@/lib/geo";
import { giftsOf } from "@/lib/gift";
import { SUPPORT } from "@/lib/ses";
import { Clarity } from "@/app/(funnels)/Clarity";
import { BIBLE_FUNNEL } from "@/lib/bibleCounts";
import { BibleOrder } from "./BibleOrder";
import { cardActivity } from "./bible-credit";
import { copyFor } from "./copy";
import { LoginForm } from "./LoginForm";
import a from "./account.module.css";

// The customer login, m.thegrind.studio/account (grind-studio-landing-pages
// forwards it here): signed out, the email form; signed in, every purchase
// with its downloads (lib/account.ts).
// Language: English, always (no language switch).
export const dynamic = "force-dynamic";

const DATES: Record<Lang, string> = { en: "en-US", fr: "fr-FR", es: "es-ES", de: "de-DE", it: "it-IT" };

async function pageState() {
  const jar = await cookies();
  const session = readSession(jar.get(SESSION_COOKIE)?.value);
  const [purchases, cards] = await Promise.all([
    session ? purchasesOf(session.e) : [],
    session ? giftsOf(session.e).catch((err) => {
      console.error("account: gift cards", err instanceof Error ? err.message : err);
      return [];
    }) : [],
  ]);
  // Only read activity for cards visitors can see on their own BIBLE orders.
  const eligible = new Set(purchases.filter((p) => p.funnel === BIBLE_FUNNEL).map((p) => p.id));
  const gifts = new Map(cards.map((c) => [c.sourceOrder, c]));
  const activity = await cardActivity(cards.filter((card) => eligible.has(card.sourceOrder)));
  // English always: the store and its "My downloads" are in English, no switch.
  const lang: Lang = "en";
  return { session, purchases, gifts, activity, lang };
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: copyFor("en").meta, robots: { index: false, follow: false } };
}

export default async function Account({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  const { session, purchases, gifts, activity, lang } = await pageState();
  const c = copyFor(lang);
  const date = new Intl.DateTimeFormat(DATES[lang], { day: "numeric", month: "long", year: "numeric" });

  return (
    <main className={`${a.page} ${poppins.variable}`} lang={lang}>
      <Clarity />
      <header className={a.top}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={a.logo} src="/funnels/midi-drum-kit/logo.webp" alt="GRIND STUDIO" width={360} height={42} />
        <nav className={a.tools} aria-label="Account">
          {session && (
            <form method="post" action="/api/checkout/account/session">
              <button className={a.signOut} type="submit">
                {c.signOut}
              </button>
            </form>
          )}
        </nav>
      </header>

      {session ? (
        <section className={a.library}>
          <h1 className={a.title}>{c.hello}</h1>
          <p className={a.lead} data-clarity-mask="True">
            {c.sub(session.e)}
          </p>
          {purchases.length === 0 && <p className={a.none}>{c.none}</p>}
          <ul className={a.items}>
            {purchases.map((p) => {
              const gift = gifts.get(p.id);
              if (p.funnel === BIBLE_FUNNEL && p.files.some(f => f.key === "pack")) {
                return <BibleOrder key={p.id} purchase={p} gift={gift} activity={activity.get(p.id)} bought={p.date ? c.bought(date.format(p.date)) : undefined} />;
              }
              return (
                <li key={p.id} className={a.item}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className={a.cover} src={p.cover} alt="" width={120} height={120} loading="lazy" decoding="async" />
                  <div className={a.itemBody}>
                    <h2 className={a.name}>{p.name}</h2>
                    {p.date && <p className={a.date}>{c.bought(date.format(p.date))}</p>}
                    <div className={a.files}>
                      {p.files.map((f, i) => (
                        <a key={f.key} className={i === 0 ? a.file : a.fileAlt} href={f.href}>
                          <svg viewBox="0 0 512 512" aria-hidden width="14" height="14">
                            <path
                              fill="currentColor"
                              d="M288 32c0-17.7-14.3-32-32-32s-32 14.3-32 32v242.7l-73.4-73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l128 128c12.5 12.5 32.8 12.5 45.3 0l128-128c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L288 274.7V32zM64 352c-35.3 0-64 28.7-64 64v32c0 35.3 28.7 64 64 64h384c35.3 0 64-28.7 64-64v-32c0-35.3-28.7-64-64-64H346.5l-45.3 45.3c-25 25-65.5 25-90.5 0L165.5 352H64z"
                            />
                          </svg>
                          {"plain" in f && f.plain ? f.label : `${c.download} ${f.label}`}
                        </a>
                      ))}
                    </div>
                    {gift && (
                      <p className={a.gift} data-clarity-mask="True">
                        Your {isCurrency(p.currency) ? SIGN[listOf(p.currency)] : ""}
                        {gift.amountCents / 100} gift card: <b>{gift.code}</b>. <a href={`/shop/cart?gift=${gift.code}`}>Use it on shop packs marked “Add to cart”</a>
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {!purchases.some(p => p.funnel === BIBLE_FUNNEL) && <BibleInvite account={session.e} />}
        </section>
      ) : (
        <section className={a.card}>
          <h1 className={a.title}>{c.title}</h1>
          <p className={a.lead}>{c.lead}</p>
          <ol className={a.steps}>
            {c.steps.map((s, i) => (
              <li key={s} className={a.step}>
                <span className={a.num} aria-hidden>
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
          {expired && (
            <p className={a.notice} role="alert">
              {c.expired}
            </p>
          )}
          <LoginForm
            key={lang}
            lang={lang}
            words={{
              label: c.label,
              placeholder: c.placeholder,
              button: c.button,
              busy: c.busy,
              invalid: c.invalid,
              failed: c.failed,
              wait: c.wait,
              off: c.off,
              sentTitle: c.sentTitle,
              sentLead: c.sentLead("{email}"),
              sentHelp: c.sentHelp,
              again: c.again,
              dev: c.dev,
            }}
          />
        </section>
      )}

      <p className={a.support}>
        {c.support} <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>
      </p>
    </main>
  );
}
