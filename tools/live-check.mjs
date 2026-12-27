// Opens the public pages and looks for what must be on them. After every production deploy and once an hour
// (.github/workflows/live-check.yml); a failure emails the owner through /api/live-check.
// Why: on 2026-12-25 a deploy took the BIBLE's countdown and two bonuses off the site and nobody was told for hours.
// By hand: node tools/live-check.mjs
//
// Add what a page must never lose; change its line in the same commit that takes something off on purpose.
// The price has no currency sign: GitHub's machines are in the US and see dollars.
// `until` / `from`: the line only counts before / after that moment. The visits are never counted: no JavaScript runs.
const BIBLE_CLOSE = "2026-12-28T05:00:00Z"; // app/free/bible/launch.ts LAUNCH.close
const SITE = process.env.SITE || "https://m.thegrind.studio";

export const CHECKS = [
  { path: "/midi-drums-bible", until: BIBLE_CLOSE, has: ["297", "Every beat you need.", "As a full song.", "1M+ MIDI files", "share-six.jpg", "Six bonuses", "Sales close in", "EXODUS", "REVELATION", "ORACLE", "PSALMS", "Drunk Swing Grooves II", 'id="swing"'] }, // the buy button is drawn in the browser (BuyGate.tsx)
  { path: "/midi-drums-bible/video", until: BIBLE_CLOSE, has: ["x8a674qu8h", "297", "Every beat you need.", "As a full song.", "1M+ MIDI files", "share-six.jpg", "Six bonuses", "Sales close in", "EXODUS", "REVELATION", "ORACLE", "PSALMS", "Drunk Swing Grooves II", 'id="swing"'] },
  { path: "/midi-drums-bible/order", until: BIBLE_CLOSE, has: ["297", "Sales close in", "PSALMS", "Drunk Swing Grooves II", 'name="firstName"', 'name="email"', "Go to step 2", "No longer available"], absent: ["top-hits-2", "YES! Ship me the Collector Box!"] },
  { path: "/api/checkout/countdown?c=bible", until: BIBLE_CLOSE, type: "image/gif" },
  { path: "/midi-drums-bible/oracle", has: ["ORACLE"] },
  { path: "/en/midi-drum-kit", has: ["MIDI Drum Kit", 'href="/midi-drum-kit/order"'] },
  { path: "/midi-drum-kit/order", has: ["MIDI Drum Kit"] },
  { path: "/jazz-midi-pack", has: ["Jazz MIDI", 'href="/jazz-midi-pack/order"'] },
  { path: "/jazz-midi-pack/order", has: ["Jazz MIDI Pack"] },
  { path: "/famous-beats-bundle", has: ["Famous Beats", 'href="/famous-beats-bundle/order"'] },
  { path: "/famous-beats-bundle/order", has: ["Famous Beats"] },
  { path: "/top-hits-midi-bundle", has: ["TOP HITS", 'href="/top-hits-midi-bundle/order"'] },
  { path: "/top-hits-midi-bundle/order", has: ["TOP HITS"] },
  { path: "/drunk-swing-grooves", has: ["Drunk Swing Grooves", 'href="/drunk-swing-grooves/order"'] },
  { path: "/drunk-swing-grooves/order", has: ["Drunk Swing Grooves"] },
  { path: "/shop", has: ["All packs"] },
  { path: "/account", has: ["Your downloads"] },
];

/** What is wrong with one page, or null. */
async function problem(c) {
  const url = SITE + c.path + (c.path.includes("?") ? "&" : "?") + "live-check=1";
  try {
    // A crawler's name: a landing with an A/B test then always answers with the same page (proxy.ts CRAWLER).
    const res = await fetch(url, { headers: { "user-agent": "GrindLiveCheck bot" }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return `${c.path}: answers ${res.status}`;
    if (c.type) return (res.headers.get("content-type") ?? "").startsWith(c.type) ? null : `${c.path}: not a ${c.type}`;
    const html = (await res.text()).replaceAll("<!-- -->", "");
    const unexpected = c.absent?.filter((t) => html.includes(t));
    if (unexpected?.length) return `${c.path}: unexpected ${unexpected.join(", ")}`;
    const missing = c.has.filter((t) => !html.includes(t));
    return missing.length ? `${c.path}: missing ${missing.join(", ")}` : null;
  } catch (e) {
    return `${c.path}: ${e instanceof Error ? e.message : e}`;
  }
}

const now = Date.now();
let left = CHECKS.filter((c) => (!c.until || now < Date.parse(c.until)) && (!c.from || now >= Date.parse(c.from)));
const total = left.length;
let problems = [];
// Three rounds: a page cached for a minute, or one slow answer, is not a broken page.
for (let round = 0; round < 3 && left.length; round++) {
  if (round) await new Promise((r) => setTimeout(r, Number(process.env.WAIT_MS ?? 25_000)));
  const said = await Promise.all(left.map(problem));
  left = left.filter((_, i) => said[i]);
  problems = said.filter(Boolean);
}
// The workflow's "test" box: one alert email with nothing wrong, to see that it arrives.
const test = process.env.TEST_ALERT === "true";
if (test) problems = ["PROVA: l'avviso funziona, sul sito non manca niente"];
if (!problems.length) {
  console.log(`${total} checks passed on ${SITE}`);
} else {
  console.error(problems.join("\n"));
  if (process.env.SHOTS_TOKEN && process.env.QUIET !== "1") {
    const res = await fetch(`${process.env.ALERT_ORIGIN || "https://funnnnels.com"}/api/live-check`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.SHOTS_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ problems, commit: process.env.COMMIT ?? "" }),
    }).catch((e) => ({ ok: false, status: String(e) }));
    console.error(res.ok ? "The owner was emailed." : `The alert email failed: ${res.status}`);
    if (test && res.ok) process.exit(0);
  }
  process.exitCode = 1;
}
