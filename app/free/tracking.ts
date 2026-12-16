import { AFTER_LOAD } from "@/app/(funnels)/midi-drum-kit/landing";
import { funnel as drumKit } from "@/app/(funnels)/midi-drum-kit/funnel";
import { PREVIEW_JS } from "@/lib/beacon";

// The tracking every free page carries (the ClickFunnels clones in ./render.ts
// and the MIDI DRUMS BIBLE list and video pages): the Meta Pixel, the OpenAI
// pixel, neo and Clarity, loaded once the page has shown. Never on local or
// preview hosts or the owner's devices (PREVIEW_JS).
//
// The BIBLE pages had none until 2026-12-16: the early-access retargeting spent
// €36 for ~840 page views and 1 signup, neo saw none of those visits and Meta,
// with no Lead to learn from, bought the cheapest clicks it could find.
const OFF = String(/^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$|\.local$|\.vercel\.app$/);
const { metaPixelId, clarityId, neoSnippet } = drumKit.tracking;
const OPENAI_PIXEL = "5mRtfB9FENm47qEAXjp8di"; // ClickFunnels' pages' oaiq("init")

/** The script's body, without the <script> tag. */
export const FREE_TRACKING_JS = `
(function () {
  if (${OFF}.test(location.hostname) || ${PREVIEW_JS}) return;
  window.clarity = window.clarity || function () { (clarity.q = clarity.q || []).push(arguments); };
  clarity('set', 'landing', location.pathname.replace(/\\/$/, '') || '/');
  if (!window.fbq) {
    var n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
  }
  fbq('init', '${metaPixelId}');
  fbq('track', 'PageView');
  if (!window.oaiq) { var q = window.oaiq = function () { q.q.push(arguments); }; q.q = []; }
  oaiq('init', { pixelId: '${OPENAI_PIXEL}' });
  ${AFTER_LOAD}(['https://connect.facebook.net/en_US/fbevents.js', 'https://bzrcdn.openai.com/sdk/oaiq.min.js', '${neoSnippet}', 'https://www.clarity.ms/tag/${clarityId}']);
})();
`;
