import { after, NextResponse, type NextRequest } from "next/server";
import { COUNTRY_COOKIE, currencyFor, visitorCountry } from "@/lib/geo";
import { KIT_HOME } from "@/lib/liveUrl";
import { LANGS as DRUM_KIT_LANGS } from "@/app/(funnels)/midi-drum-kit/i18n";
import { isLp, LP, type LpVariant } from "@/app/(funnels)/midi-drum-kit/landingTest";
import { isAccent, type AccentVariant } from "@/app/(funnels)/midi-drum-kit/accentTest";
import { isHl, type HlVariant } from "@/app/(funnels)/midi-drum-kit/headlineTest";
import { FBB_LP, isFbbLp, type FbbLp } from "@/app/(funnels)/famous-beats-bundle/landingTest";
import { isLive } from "@/app/blog/schedule";
import { CF_PATHS as FREE_PAGES, CF_REDIRECTS as FREE_REDIRECTS } from "@/app/free/packs";
import { BF, bfLive } from "@/lib/blackFriday";
import { dealByCode } from "@/lib/personalDeals";
import { openFile } from "@/lib/downloadLink";
import { presignedDownload, r2Configured } from "@/lib/r2";
import { ADMIN_COOKIE, adminCookie, newAdminSession, readAdminSession, safeNext } from "@/lib/adminSession";

// funnnnels.com is the dashboard, behind ADMIN_PASSWORD (typed on /login, kept
// as a signed cookie: lib/adminSession.ts). Funnels are public
// but live on their brand's domain: m.thegrind.studio forwards /jazz-midi-pack
// here (rewrites in grind-studio-landing-pages/vercel.json, which also pass the
// visitor's country), so on funnnnels.com those paths redirect to the brand.
//
// Without ADMIN_PASSWORD the dashboard is open in `next dev` and locked in
// production, so a deploy that forgot the variable fails closed.

// Funnel slug → its public home. Only the dashboard hosts redirect; the
// *.vercel.app origin must keep serving the pages the brand domain forwards.
const FUNNEL_HOME: Record<string, string> = {
  "jazz-midi-pack": "https://m.thegrind.studio",
  "top-hits-midi-bundle": "https://m.thegrind.studio",
  "top-hits-chords": "https://m.thegrind.studio",
  "midi-drum-kit": "https://m.thegrind.studio",
  "famous-beats-bundle": "https://m.thegrind.studio",
  "drunk-swing-grooves": "https://m.thegrind.studio",
  "midi-drums-bible": "https://m.thegrind.studio",
  account: "https://m.thegrind.studio", // the customer login (app/account)
  shop: "https://m.thegrind.studio", // the shop (app/shop)
  home: "https://m.thegrind.studio", // the homepage (app/home), the brand domain's /
  links: "https://m.thegrind.studio", // the Instagram link in bio (app/links)
  "terms-and-conditions": "https://m.thegrind.studio", // the legal pages (app/legal)
  "privacy-policy": "https://m.thegrind.studio",
  "refund-policy": "https://m.thegrind.studio",
  free: "https://m.thegrind.studio", // the free packs' pages and downloads (app/free)
  blog: "https://m.thegrind.studio", // the blog (app/blog)
};
// Terms, Privacy, Refund policy: served by app/legal at ClickFunnels' paths.
const LEGAL = new Set(["/terms-and-conditions", "/privacy-policy", "/refund-policy"]);
const CF_LOGIN = /^\/(customer-center|contacts\/sign_in)(\/.*)?$/;
const DASHBOARD_HOSTS = new Set(["funnnnels.com", "www.funnnnels.com"]);

// Funnel pages cached on the CDN once per currency (app/(funnels)/<slug>/[currency]).
// The visitor keeps the plain URL; the country comes from ?country= (the
// brand domain's rewrite sets it, and it lets you preview either price) or
// from Vercel's geo header, and also goes into a cookie for the checkout.
const CURRENCY_PAGES = new Set(["/jazz-midi-pack", "/jazz-midi-pack/order", "/jazz-midi-pack/black-friday", "/jazz-midi-pack/black-friday/order", "/jazz-midi-pack/offer", "/jazz-midi-pack/vol2", "/top-hits-midi-bundle", "/top-hits-midi-bundle/order", "/top-hits-midi-bundle/offer", "/top-hits-chords", "/top-hits-chords/order", "/top-hits-chords/offer", "/top-hits-chords/offer-2", "/famous-beats-bundle", "/famous-beats-bundle/order", "/famous-beats-bundle/offer", "/drunk-swing-grooves", "/drunk-swing-grooves/order", "/drunk-swing-grooves/offer", "/drunk-swing-grooves/offer-2", "/midi-drums-bible", "/midi-drums-bible/video", "/midi-drums-bible/order", "/midi-drum-kit/bounce", "/midi-drum-kit/why-your-drums-sound-stiff", "/midi-drum-kit/why-your-trap-drums-sound-stiff", "/midi-drum-kit/why-your-hip-hop-drums-sound-stiff", "/midi-drum-kit/why-your-first-beats-sound-stiff", "/midi-drum-kit/why-type-beats-sound-the-same", "/midi-drum-kit/why-your-drums-still-sound-stiff", "/home", "/links"]);

// Launch-kit products (dashboard → Launches) live at /<slug> and are served by
// app/(funnels)/[slug]: the page per currency, /<slug>/thank-you and
// /<slug>/download. Their slugs are in the database, so any first path segment
// that isn't one of the app's own routes counts as a product path: public,
// currency-rewritten, and a 404 if no such product exists. Keep this list in
// sync with RESERVED_SLUGS in lib/products.ts.
// Funnels sold in several languages: English at /<slug>, the others at
// /<lang>/<slug>. Their landing, order and thank-you pages are cached per
// language (and per currency) at /<slug>/<lang>/…, see localized().
const LOCALIZED: Record<string, readonly string[]> = { "midi-drum-kit": DRUM_KIT_LANGS };
const LANG_PREFIXES = new Set(["fr", "it", "de", "nl", "es"]);

const APP_SEGMENTS = new Set(["", "api", "login", "funnels", "p", "account", "unsubscribe", "jazz-midi-pack", "top-hits-midi-bundle", "top-hits-chords", "midi-drum-kit", "famous-beats-bundle", "drunk-swing-grooves", "midi-drums-bible", "shop", "home", "links", "coaching", "legal", "terms-and-conditions", "privacy-policy", "refund-policy", "free", "blog", ...LANG_PREFIXES]);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** /fr/midi-drum-kit/order → { slug, lang: "fr", page: "order" }; null for anything else. */
// The pages a localized funnel has after its /<lang>/<slug>.
const LOCAL_PAGES = ["", "order", "offer", "last-offer", "jazz-offer", "vol2-offer", "vol2", "thank-you", "black-friday", "black-friday/order"] as const;

// The Black Friday copies (lib/blackFriday.ts): /[<lang>/]midi-drum-kit/black-friday[/order] and
// /jazz-midi-pack/black-friday[/order]. Until Black Friday ends they are rewritten like the funnels' own pages (and the
// visitor gets the Black Friday cookie, the letter their page views count under); from then on they redirect to the
// funnel's own page, at its regular price. m[1] the funnel's address, m[2] "/order" or nothing.
const BF_PAGE = new RegExp(`^(/(?:(?:fr|it|de|nl|es)/)?(?:${BF.funnels.join("|")}))/${BF.path}(/order)?/?$`);

function localized(pathname: string): { slug: string; lang: string; page: (typeof LOCAL_PAGES)[number] } | null {
  const parts = pathname.replace(/\/$/, "").split("/");
  const lang = LANG_PREFIXES.has(parts[1]) ? parts[1] : "en";
  const at = lang === "en" ? 1 : 2;
  const slug = parts[at];
  const page = LOCAL_PAGES.find((p) => p === parts.slice(at + 1).join("/"));
  if (!LOCALIZED[slug]?.includes(lang) || page === undefined) return null;
  return { slug, lang, page };
}

// The shop (app/shop, dashboard → Shop): /shop, /shop/cart and
// /shop/<product> are cached per currency at /shop/<currency>[/…], like the
// funnels; its thank-you page and downloads aren't. Public; on the dashboard
// hosts it redirects to the brand domain (FUNNEL_HOME).
// Returns what follows /shop ("", "/cart", "/<product>"), or null.
function shopPage(pathname: string): string | null {
  const m = pathname.replace(/\/$/, "").match(/^\/shop(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?$/);
  if (!m || m[1] === "thank-you" || m[1] === "download") return null;
  return m[1] ? `/${m[1]}` : "";
}

function kitSlug(pathname: string): string | null {
  const seg = pathname.split("/")[1] ?? "";
  return !APP_SEGMENTS.has(seg) && SLUG.test(seg) ? seg : null;
}

const PUBLIC = [
  /^\/(api\/)?login$/, // the dashboard's sign-in page and its API (app/login)
  /^\/p\//, // pages published from the builder
  /^\/jazz-midi-pack(\/|$)/,
  /^\/top-hits-midi-bundle(\/|$)/,
  /^\/top-hits-chords(\/|$)/,
  /^\/midi-drum-kit(\/|$)/,
  /^\/famous-beats-bundle(\/|$)/,
  /^\/drunk-swing-grooves(\/|$)/,
  /^\/midi-drums-bible(\/|$)/, // MIDI DRUMS BIBLE, the €297 launch (app/(funnels)/midi-drums-bible)
  /^\/shop(\/|$)/, // the shop's pages, its thank-you page and downloads
  /^\/home(\/|$)/, // the homepage
  /^\/links(\/|$)/, // the Instagram link in bio
  /^\/coaching$/, // 1:1 coaching application (app/coaching)
  /^\/api\/coaching\/apply$/,
  /^\/legal\/[a-z-]+$/, // the legal pages
  /^\/free\/[a-z-]+(\/[a-z-]+)?$/, // the free packs' pages and downloads (app/free)
  /^\/free\/bible\/\d$/, // MIDI DRUMS BIBLE launch videos (app/free/bible/[n])
  /^\/blog(\/(og\/)?[a-z0-9-]+)?\/?$/, // the blog, its posts and their share pictures (app/blog)
  /^\/(robots\.txt|sitemap\.xml)$/, // for search engines (app/robots.ts, app/sitemap.ts)
  /^\/api\/checkout\/shop\/(intent|paypal|gift)$/, // gift: a gift card's balance and the orders it pays in full (lib/gift.ts)
  /^\/funnels\/[^/]+\/.+\.[a-z0-9]+$/, // funnel assets in /public (audio, zips)
  /^\/api\/optin$/,
  /^\/api\/live-check$/, // the alert when a public page lost something (tools/live-check.mjs), its own token
  /^\/api\/shots$/, // new screenshots of the funnel pages, from the GitHub Action (its own SHOTS_TOKEN)
  /^\/api\/checkout\/(lead|intent|paypal|paypal\/return|view|here|me|upsell|owned|go|open|countdown|resume|bonus|blog|recent|bible|bible\/comment|bible\/early|bible\/box)$/, // go, open: a click on / an open of an email (lib/mail.ts); countdown: the picture in the launch emails (lib/emailClock.ts); resume: its saved cart; here, me: dashboard → Live; bonus: the Drum Kit order page's 5-minute clock; owned: an upsell page asking if the buyer has it already; recent: the recent-buyer pop-up (lib/salesPop.ts)
  /^\/account$/, // the customer login and its API
  /^\/api\/checkout\/account\/(login|verify|session)$/,
  // Email: Stripe's webhook, the email job (its own CRON_SECRET), unsubscribing.
  /^\/api\/sms\/inbound$/, // Twilio signature verified inside the handler
  /^\/api\/webhooks\/stripe$/,
  /^\/api\/cron\/email$/,
  /^\/api\/cron\/support-agent$/, // the support agent (lib/supportAgent.ts), same CRON_SECRET
  /^\/api\/cron\/downloads-check$/, // every downloadable zip checked in storage, same CRON_SECRET
  /^\/unsubscribe$/,
  /^\/api\/email\/unsubscribe$/,
  /^\/favicon\.ico$/,
];

// Old addresses still printed on live ads. The August FBB ads link to the ClickFunnels-era
// www.thegrind.studio/famous-beats-midi-bundle, which forwards here; read as a launch-kit slug it
// was a 404. Handled here, not in next.config redirects: this proxy rewrites the path first.
// The query (utm_*, campaign/adset/ad ids, fbclid) rides along.
const OLD_PATHS: Record<string, string> = {
  "/famous-beats-midi-bundle": "/famous-beats-bundle",
  "/en/famous-beats-midi-bundle": "/famous-beats-bundle",
};

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Some mail clients open a link with the HTML entity still in it
  // (…/download?order=pi_…&amp;file=vol2): `file` then reads as "amp;file", the
  // download falls back to the main pack and a Vol. 2 link answers 403 (a
  // buyer's quoted reply showed &amp; in our links, 2026-12-08). The public
  // download routes only: served as if the query were right (a rewrite, so
  // the brand domain stays and nothing else in this proxy is skipped elsewhere).
  // Read from the raw URL: nextUrl re-serializes the query and turns the ; into %3B.
  const search = new URL(request.url).search;
  // A paid R2 zip, after its route checked the order (lib/downloadLink.ts): the
  // CDN fetches it from R2 and passes it on under this address, so no function
  // holds the file in memory. Vercel appends this request's query to the
  // rewrite's destination, so the link is signed with it (R2 checks every
  // parameter) and left out of the link itself. A bad or expired token gets a 403.
  const dl = /\/download(\/[^/]+)?$/.test(pathname) ? request.nextUrl.searchParams.get("dl") : null;
  if (dl) {
    const file = r2Configured() ? openFile(dl) : null;
    if (!file) return new NextResponse("This download link has expired. Open the download page again for a fresh one.", { status: 403, headers: { "cache-control": "no-store" } });
    const carried = [...new URLSearchParams(search).entries()];
    return NextResponse.rewrite(presignedDownload(file.key, file.name, 600, carried));
  }
  if (/\/download(\/[^/]+)?$/.test(pathname) && /&amp(;|%3B)/i.test(search)) {
    const url = request.nextUrl.clone();
    url.search = search.replace(/&amp(;|%3B)/gi, "&");
    return NextResponse.rewrite(url);
  }

  const moved = OLD_PATHS[pathname.replace(/\/$/, "")];
  if (moved) {
    const url = request.nextUrl.clone();
    url.pathname = moved;
    return NextResponse.redirect(url, 307);
  }

  // The Black Friday copies after Black Friday: the regular page, at the regular price (the clock reloads onto this).
  const bf = pathname.match(BF_PAGE);
  if (bf && !bfLive()) {
    const url = request.nextUrl.clone();
    // Bare /midi-drum-kit is the old Astro landing: the Drum Kit's own page is /en/midi-drum-kit.
    const base = bf[1] === "/midi-drum-kit" ? "/en/midi-drum-kit" : bf[1];
    url.pathname = `${base}${bf[2] ?? ""}`;
    return NextResponse.redirect(url, 307);
  }

  // Stripe sends a card buyer back with ?payment_intent=…&redirect_status=succeeded
  // (to the first upsell, or the thank-you page): the order is recorded on
  // arrival, before any upsell, after the page is on its way (lib/stripeSales.ts).
  const paid = request.nextUrl.searchParams.get("payment_intent");
  if (paid && request.nextUrl.searchParams.get("redirect_status") === "succeeded") {
    after(() => import("@/lib/stripeSales").then((m) => m.recordStripePayment(paid)));
  }
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();

  // The free packs' ClickFunnels pages (app/free/packs.ts), at their old paths,
  // served by app/free/<page>. The funnels' own addresses (which ClickFunnels
  // redirected to their first page) show that page in place: a redirect from
  // here would name this origin, not the brand domain that forwards to it.
  const plain = pathname.replace(/\/$/, "");
  const free = FREE_PAGES[FREE_REDIRECTS[plain] ?? plain];
  if (free) {
    if (DASHBOARD_HOSTS.has(host)) return NextResponse.redirect(`${KIT_HOME}${pathname}${request.nextUrl.search}`, 308);
    const url = request.nextUrl.clone();
    url.pathname = `/free/${free}`;
    return NextResponse.rewrite(url);
  }

  // ClickFunnels' customer login (www.thegrind.studio/customer-center, which
  // sent buyers on to /contacts/sign_in): its old links and bookmarks now open
  // ours, shown in place, since a redirect from here would leave the brand
  // domain that forwards to us.
  // A blog post that isn't out yet (app/blog/schedule.ts) doesn't exist until its day, nor does its share picture.
  const blogPost = plain.match(/^\/blog\/(?:og\/)?([a-z0-9-]+)$/)?.[1];
  // (`next dev` shows it with ?soon=1, to read a scheduled post before its day.)
  const peek = process.env.NODE_ENV !== "production" && request.nextUrl.searchParams.get("soon") === "1";
  if (blogPost && !isLive(blogPost) && !peek) return new NextResponse("Not found", { status: 404, headers: { "cache-control": "no-store" } });

  if (LEGAL.has(pathname.replace(/\/$/, ""))) {
    const url = request.nextUrl.clone();
    url.pathname = `/legal${pathname.replace(/\/$/, "")}`;
    return NextResponse.rewrite(url);
  }

  if (CF_LOGIN.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/account";
    return NextResponse.rewrite(url);
  }

  const slug = kitSlug(pathname);
  const loc = localized(pathname);
  const home = FUNNEL_HOME[loc?.slug ?? pathname.split("/")[1]] ?? (slug ? KIT_HOME : undefined);
  // The dashboard's editor (funnel map → Edit) shows a page here, in place,
  // with ?edit=1, to whoever is signed in to the dashboard.
  // Asked by someone who isn't, it goes to the sign-in page and back instead of leaving.
  const wantsEdit = request.nextUrl.searchParams.get("edit") === "1" && DASHBOARD_HOSTS.has(host);
  if (home && wantsEdit && !isAdmin(request)) return signIn(request);
  const editing = wantsEdit && isAdmin(request);
  if (home && DASHBOARD_HOSTS.has(host) && !editing) {
    return NextResponse.redirect(`${home}${pathname}${request.nextUrl.search}`, 308);
  }

  if (loc) {
    const url = request.nextUrl.clone();
    if (loc.page === "thank-you") {
      url.pathname = `/${loc.slug}/${loc.lang}/thank-you`;
      return NextResponse.rewrite(url);
    }
    const country = visitorCountry(request.headers, request.nextUrl.searchParams.get("country"));
    // The MIDI Drum Kit landing's A/B test (app/(funnels)/midi-drum-kit/landingTest.ts): the old
    // page or the new one at the same address, 50/50, each visitor kept on theirs by a cookie; since 2026-11-12
    // evening everyone gets the new one (LP.live).
    const lp = loc.slug === "midi-drum-kit" && !loc.page && LP.langs.includes(loc.lang) ? landingVariant(request) : null;
    // The Black Friday copy is the new landing's, in its languages: the others go to the English one.
    if (bf && !LP.langs.includes(loc.lang)) {
      const en = request.nextUrl.clone();
      en.pathname = `/${loc.slug}/${loc.page}`;
      return NextResponse.redirect(en, 307);
    }
    url.pathname = `/${loc.slug}/${loc.lang}${loc.page ? `/${loc.page}` : ""}${lp && lp.variant !== "lp-old" ? "/new" : ""}/${currencyFor(country, true)}`;
    const res = NextResponse.rewrite(url);
    res.cookies.set(COUNTRY_COOKIE, country, { path: "/", sameSite: "lax" });
    if (lp?.assign) res.cookies.set(LP.cookie, lp.variant, { path: "/", sameSite: "lax", maxAge: 15552000 });
    if (bf) res.cookies.set(BF.cookie, BF.variant, { path: "/", sameSite: "lax", maxAge: 7 * 86400 });
    return res;
  }

  const shop = shopPage(pathname);
  if (shop !== null) {
    const country = visitorCountry(request.headers, request.nextUrl.searchParams.get("country"));
    const url = request.nextUrl.clone();
    url.pathname = `/shop/${currencyFor(country)}${shop}`;
    const res = NextResponse.rewrite(url);
    res.cookies.set(COUNTRY_COOKIE, country, { path: "/", sameSite: "lax" });
    return res;
  }

  // A personal-price link (lib/personalDeals.ts): /<funnel>/order/<code>, the order page at that buyer's price, per currency.
  const dealPath = pathname.match(/^\/([a-z0-9-]+)\/order\/(pd-[a-z0-9-]+)\/?$/);
  const deal = dealPath ? dealByCode(dealPath[2]) : undefined;
  if (dealPath && deal && deal.funnel === dealPath[1]) {
    const country = visitorCountry(request.headers, request.nextUrl.searchParams.get("country"));
    const url = request.nextUrl.clone();
    url.pathname = `/${deal.funnel}/order/${currencyFor(country, true)}/${deal.code}`;
    const res = NextResponse.rewrite(url);
    res.cookies.set(COUNTRY_COOKIE, country, { path: "/", sameSite: "lax" });
    return res;
  }

  const page = pathname.replace(/\/$/, "");
  if (CURRENCY_PAGES.has(page) || (slug && page === `/${slug}`)) {
    const country = visitorCountry(request.headers, request.nextUrl.searchParams.get("country"));
    const url = request.nextUrl.clone();
    // The Famous Beats landing test (app/(funnels)/famous-beats-bundle/landingTest.ts): one of its
    // pages at the same address, evenly, each visitor kept on theirs by a cookie. The dashboard's
    // editor always gets the page that was live before the test.
    const fbb = page === "/famous-beats-bundle" && !editing ? fbbVariant(request) : null;
    // The code funnels show pounds and francs too; a launch kit (slug) keeps euros and dollars.
    url.pathname = `${page}${fbb ? FBB_LP.route[fbb.variant] : ""}/${currencyFor(country, CURRENCY_PAGES.has(page) && page !== "/home")}`;
    const res = NextResponse.rewrite(url);
    res.cookies.set(COUNTRY_COOKIE, country, { path: "/", sameSite: "lax" });
    if (fbb?.assign) res.cookies.set(FBB_LP.cookie, fbb.variant, { path: "/", sameSite: "lax", maxAge: 15552000 });
    if (bf) res.cookies.set(BF.cookie, BF.variant, { path: "/", sameSite: "lax", maxAge: 7 * 86400 });
    return res;
  }

  // Already signed in: the sign-in page opens what it was asked for.
  if (pathname === "/login" && isAdmin(request)) {
    return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url), 307);
  }
  if (slug || PUBLIC.some((re) => re.test(pathname))) return NextResponse.next();

  if (!process.env.ADMIN_PASSWORD && process.env.NODE_ENV === "production") {
    return new NextResponse("ADMIN_PASSWORD is not set", { status: 503 });
  }
  if (!isAdmin(request)) return signIn(request);
  const res = NextResponse.next();
  if (readAdminSession(request.cookies.get(ADMIN_COOKIE)?.value)?.renew) res.cookies.set(ADMIN_COOKIE, newAdminSession(), adminCookie);
  return res;
}

/**
 * Which landing this visitor sees: ?lp=old|new shows one without touching their cookie (a look,
 * the funnel map's lanes); else their cookie's; else one of the two at random, kept from now on.
 */
function landingVariant(request: NextRequest): { variant: LpVariant | AccentVariant | HlVariant; assign: boolean } {
  const asked = request.nextUrl.searchParams.get("lp");
  if (asked === "old" || asked === "new") return { variant: `lp-${asked}`, assign: false };
  const kept = request.cookies.get(LP.cookie)?.value;
  // the accent colour test (midi-drum-kit/accentTest.ts): the new page in one of its colours, kept per visitor
  if (LP.draw) {
    if ((isAccent(kept) || isHl(kept)) && LP.draw.includes(kept)) return { variant: kept, assign: false };
    return { variant: LP.draw[Math.floor(Math.random() * LP.draw.length)], assign: true };
  }
  // no split (LP.live): everyone on that page, their cookie set to it
  if (LP.live) return { variant: LP.live, assign: kept !== LP.live };
  if (isLp(kept)) return { variant: kept, assign: false };
  return { variant: Math.random() < 0.5 ? "lp-old" : "lp-new", assign: true };
}

const CRAWLER = /bot\b|Google-InspectionTool|GoogleOther|crawl|spider|slurp|facebookexternalhit|whatsapp|preview/i;

/** The same for the Famous Beats landing: ?lp=old|jazz|… is a look, else the cookie's page, else one at random, kept. */
function fbbVariant(request: NextRequest): { variant: FbbLp; assign: boolean } {
  const asked = `fbb-${request.nextUrl.searchParams.get("lp")}`;
  if (isFbbLp(asked)) return { variant: asked, assign: false };
  // Search engines and link previews (no cookies: a new draw on every visit) always read the same page, the Jazz-style
  // one, which a third of the visitors see too; the page is in Google since 2026-12-11.
  if (CRAWLER.test(request.headers.get("user-agent") ?? "")) return { variant: "fbb-jazz", assign: false };
  const kept = request.cookies.get(FBB_LP.cookie)?.value;
  // a page out of the draw (fbb-old since 2026-11-19) draws again
  if (isFbbLp(kept) && FBB_LP.split.includes(kept)) return { variant: kept, assign: false };
  return { variant: FBB_LP.split[Math.floor(Math.random() * FBB_LP.split.length)] as FbbLp, assign: true };
}

/** Not signed in: a page goes to /login and comes back after it; anything the dashboard fetches gets a plain 401. */
function signIn(request: NextRequest): NextResponse {
  const page = request.method === "GET" && (request.headers.get("accept") ?? "").includes("text/html");
  if (!page) return NextResponse.json({ error: "Sign in again" }, { status: 401, headers: { "cache-control": "no-store" } });
  const { pathname, search } = request.nextUrl;
  const url = new URL("/login", request.url);
  if (pathname + search !== "/") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url, { status: 307, headers: { "cache-control": "no-store" } });
}

/** Signed in to the dashboard; anyone in `next dev` without ADMIN_PASSWORD. */
function isAdmin(request: NextRequest): boolean {
  if (!process.env.ADMIN_PASSWORD) return process.env.NODE_ENV !== "production";
  return readAdminSession(request.cookies.get(ADMIN_COOKIE)?.value) !== null;
}

export const config = {
  // Funnel pictures, audio and zips in /public skip the proxy: they are public
  // anyway (PUBLIC above) and every run costs Vercel CPU time (free-plan limit).
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|funnels/[^/]+/.+\\.(?:webp|png|jpe?g|gif|svg|avif|ico|mp3|mp4|m4a|webm|wav|vtt|zip|mid|json|woff2?|pdf|txt)).*)"],
};
