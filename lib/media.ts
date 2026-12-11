// Where the funnels' pictures, fonts, scripts and pings are fetched from.
//
// m.thegrind.studio is served by the grind-studio-landing-pages project, which
// forwards the funnel paths here. Every file a funnel page asks for by a
// relative path (/funnels/..., /_next/static/...) made that trip too, so Vercel
// counted it twice: once on grind, once here. A MIDI Drum Kit landing alone has
// about 80 pictures. In production they are asked from funnnnels.com directly,
// counted once, and the page itself still lives on m.thegrind.studio.
// Locally and on previews MEDIA_ORIGIN is "" and everything stays relative.
// next.config.ts sets it, so the same value is inlined on the server and in the browser.
export const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN ?? "";

// A dead ClickFunnels leftover in the CF templates: 13-16 <link rel="modulepreload">
// to /assets/projects/user_pages/*.js per page, all of them 404s (each one a
// function run for the 404 page).
const DEAD_CF_PRELOAD = /<link rel=\\?"modulepreload\\?" as=\\?"script\\?" href=\\?"\/assets\/projects\/user_pages\/[^"\\]+\\?">\n?/g;

/** A funnel page's HTML with its /funnels/ files asked from MEDIA_ORIGIN (and the dead CF preloads dropped). */
export function mediaHtml(html: string): string {
  const out = html.replace(DEAD_CF_PRELOAD, "");
  if (!MEDIA_ORIGIN) return out;
  // "/funnels/x", '/funnels/x', url(/funnels/x), srcset="a.webp 1x, /funnels/b.webp 2x"
  return out.replace(/(["'(,\s])\/funnels\//g, `$1${MEDIA_ORIGIN}/funnels/`);
}
