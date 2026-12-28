import { supabase } from "@/lib/supabase";
import { codeFunnels, offeredBumps, resolveFunnel } from "@/lib/funnels";
import { unitPrice } from "@/lib/launch";
import { KIT_HOME, liveUrl, PRODUCT_TYPE, SHOP_URL } from "@/lib/liveUrl";

// What the support agent (lib/supportAgent.ts) knows about our products
// (2026-12-10, owner: "why is this agent stupid and doesn't know the answer to
// this simple question?" after it escalated "will the MIDI DRUMS BIBLE be new
// MIDI files? I have the Famous Beats Bundle"). Until then it only knew the
// names of the products and the buyer's own orders, so any question about what
// is inside a pack went to the owner.
//
// Two parts, both handed to the model with every email:
//   - FACTS: what each product is, written for customers, every line taken from
//     the product's BRIEF.md (app/(funnels)/<slug>/BRIEF.md: "every claim on the
//     pages must be in this file"). Internal notes, unfinished claims and
//     numbers the pages don't state are left out. A new product or a changed
//     pack: add or change its block here.
//   - catalogText(): read live on every run, so a product with no block below
//     is still known by name, price and page: every funnel's main product,
//     add-ons and upsells at the prices its checkout charges, and the shop's
//     live products (catalog.status = live).

export const FACTS = `MIDI DRUMS BIBLE (launch week, December 21–27, 2026)
- Page: https://m.thegrind.studio/midi-drums-bible
- Evergreen launch: people who joined the email list after the December launch get their own launch week by email, with their own deadline at midnight New York. The sales page and the checkout open for them through the links in those emails (or with the email address those emails went to). Never extend anyone's deadline or open it for an address that didn't get those emails.
- One payment of €297, $297, £297 or CHF 297. Sales close at the end of December 27 New York time. The pack is then off sale. Do not promise another date or price. All buyers including early access keep all six bonuses in their account. Sign in with the checkout email. No need to buy again.
- The two new MIDI packs are separate downloads next to the BIBLE in the account. PSALMS has 100 sets matched to specific beats, six eight-bar MIDI parts each. Verse, hook and bridge chords, hook melody, hook 808 and bridge 808. Start with Trap 01 at 154 BPM. The original chord parts differ from the 320 hit transcriptions in the optional TOP HITS Vol. 2 add-on.
- Drunk Swing Grooves II has 500 four-bar grooves in ten styles, in GM and separate-track layouts, plus 100 two-bar timing templates. Try Neo Soul 05 at 80 BPM with import quantization off. These packs contain MIDI. Load your own sounds. The original Drunk Swing Grooves and Famous Beats Bundle are separate products.
- The early-access list gets in at 11 AM New York time on December 21, everyone else at 12 PM New York. The link comes by email. Optional texts depend on availability. Anyone who wants texts can opt in separately on the signup form with the same email and number before 11 AM. During the first hour, list members can also type the email they signed up with on the sales page.
- What it is: brand new drum beats in 48 drum styles (trap, drill, Atlanta, Detroit, West Coast, boom bap, phonk, lo-fi, RnB, neo soul, funk, reggaeton, dembow, dancehall, Afrobeats, amapiano, Afro house, house, deep house, tech house, techno, trance, UK garage, Jersey club, drum and bass, jungle, dubstep, future bass, synthwave, rock and pop punk, and more).
- Every beat comes as a full song, part by part, in MIDI: intro, verse, pre-hook, hook, hook lift, switch-up, breakdown, build, outro. A full-song file plus every part on its own, in drum-rack and General MIDI versions.
- Size and downloads: 1,920 full songs in the main pack and 28,800 more in the Vault (041–640 in each style). 1,206,210 core MIDI files plus the MYSTERY extras. Download the main ZIP (104 MB) first, then choose from 6 Vault ZIPs and 5 MP3 preview ZIPs (1,920 previews). The families are Trap, Hip-Hop, Latin Caribbean and Afro, Club and Rave and Band. Club and Rave has two independent Vault parts, 4A and 4B. EXODUS and REVELATION have separate buttons too. The receipt, thank-you page and account have the downloads. Restart interrupted downloads using the same button.
- Tempos: every beat's tempo is in its file name and inside the file. The trap styles (Trap, Atlanta, Dark, Melodic, Psychedelic, Pain, Memphis and Florida Trap, RnB Trapsoul, Rage and Plugg) come both half-time (about 120 to 170 bpm, snare on beat 3) and, for a share of their beats, full-time at 70 to 90 bpm (snare on 2 and 4, hats in 32nds); the STYLE GUIDE in the zip lists each style's range.
- Three parts: GENESIS (the beats), ORACLE (you give it the speed and the feeling of your song and it finds the beats that fit), MYSTERY (open this folder in the main ZIP immediately for 240 two-bar transitions in 48 styles, each with a GM and a separate-parts MIDI version and an MP3 preview).
- Overlap with the Famous Beats Bundle: none in the beats themselves. The Famous Beats Bundle is 320 transcriptions of the drums of famous songs. The MIDI DRUMS BIBLE beats are new beats made for this pack, in 48 styles, each one a full song. They are not the Famous Beats and not remakes of them.
- The remaining bonuses are EXODUS, REVELATION, ORACLE and a gift card. EXODUS, 210 hip-hop beats in 21 styles (Trap, Atlanta Trap, Dark Trap, Melodic Trap, Psychedelic Trap, Pain Trap, Memphis Trap, Florida Trap, Slow Bounce, Drill, Rage and Plugg, Hyperpop, Detroit, West Coast, Phonk, Boom Bap, Lo-Fi, RnB Trapsoul, New Orleans Bounce, Miami Bass and Electro, Jersey Club), 10 beats per style. REVELATION, 270 beats in the other 27 styles (Reggaeton, Dembow, Moombahton, Dancehall, Reggae, Baile Funk, Afrobeats, Amapiano, Gqom, House, Deep House, Tech House, Afro House, Disco and Nu Disco, Techno, Trance, UK Garage, Footwork and Juke, Drum and Bass, Jungle and Breaks, Dubstep, EDM Trap, Future Bass, Synthwave, Funk, Neo Soul, Rock and Pop Punk), 10 beats per style. Every EXODUS and REVELATION beat is a full song, part by part, in MIDI, built like the Bible's beats (full song, extended full song, every section, every drum of the verse and hook on its own, GM copies) with an MP3 preview. They are new beats: not in the MIDI DRUMS BIBLE, not in MIDI Drum Kit Vol.2, not in any other pack. ORACLE: you give it the speed and the feeling of your song and it finds the beats that fit (https://m.thegrind.studio/midi-drums-bible/oracle).
- Free samplers (anyone, no purchase): 6 EXODUS beats at https://m.thegrind.studio/free/download/exodus-sampler (Trap, Drill, Boom Bap, Phonk, Jersey Club, West Coast) and 6 REVELATION beats at https://m.thegrind.studio/free/download/revelation-sampler (Reggaeton, Afrobeats, Amapiano, House, UK Garage, Drum and Bass), each beat as its whole folder plus an MP3.
- Collector Box (add-on on the order page, €57 / $57): a printed box (a DVD-style case) with a 16 GB USB stick, made and shipped from the US in early January, with a tracking email when it leaves. On the stick: the whole pack, the Vault, the MP3 previews, EXODUS and REVELATION as zips, plus secret hooks and secret MIDI drums that are not in the download (40 beats in 8 styles that are not in the pack: Jerk, Sexy Drill, Brazilian Phonk, Pluggnb, Afro Drill, Shatta, Bouyon, Hardstyle; and 40 hooks, one for each, same key and tempo). Buyers outside the US may pay their country's import tax or a carrier fee on delivery. Only 10 boxes are available in total as a paid extra, until launch week ends.
- TOP HITS MIDI Bundle Vol. 2 (add-on on the MIDI DRUMS BIBLE order page only, €27 / $27): 320 chord progressions (MIDI) of Billboard hit songs from 2000 to 2025 (Taylor Swift, Lady Gaga, Kelly Clarkson, Rihanna, Coldplay, Bruno Mars, Maroon 5, OneRepublic, The Weeknd, Eminem and many more), in 4 folders: Modern Pop & Ballads, Hiphop Trap & Urban, Dance & Electronic, Country Rock & Classics. Each file is the song's chords at its tempo and key (both in the file name), mostly an 8-bar loop of the main part, checked against the record. None of these songs is in TOP HITS Vol. 1 (the 1,000-progression TOP HITS MIDI Bundle) or in any other pack. It comes as one zip on the thank-you page, in the download email and in the account.
- Paying in instalments: on the MIDI DRUMS BIBLE order page, buyers paying in US dollars see Affirm (monthly payments, often $0 down) and Klarna (4 payments every 2 weeks) as tabs next to the card fields. Affirm or Klarna decides who can use it and the plan; we don't. Buyers paying in euros (and pounds, francs) don't get them: Stripe offers them only in dollars on our account. Cards, Apple Pay, Google Pay and PayPal pay in full.
- Gift card (one per qualifying launch purchase): whoever buys the MIDI DRUMS BIBLE in its launch week gets a gift card for the shop (https://m.thegrind.studio/shop) worth $25 for a USD order or €25 for other orders. The code looks like BIBLE-XXXX-XXXX and is on the thank-you page, in the download email and in the account (m.thegrind.studio/account), with a link that opens the cart with the code already in. To use it by hand: put packs in the cart, type the code in "Gift card code" under the total and press Apply. A cart that costs less than what is on the card is free (an email and one button, no card needed) and the rest stays on the card for another order. A cart that costs more: the card takes its part off and the rest is paid by card or PayPal (when less than 0.50 would be left to pay, the card takes a little less so that 0.50 is left, the smallest card payment there is; those cents stay on the card). The shop charges in euros or dollars. The card applies 25 in the shop currency. It works only in the shop cart for packs marked “Add to cart”. Standalone order pages do not accept it. "That code is not a gift card." means a typing mistake (the code has no 0, O, 1, I or L); "This gift card is used up." means nothing is left on it.
- MIDI only, no drum sounds: you play the files with your own drums in any DAW that opens .mid files. Royalty-free. 60-day quality guarantee.

ORACLE (the MIDI DRUMS BIBLE's beat finder, a web page for its buyers)
- You type the speed of your song in BPM (or tap it) and pick how it feels: sad, dark, hard, aggressive, chill, dreamy, love, summer, club or bouncy. It lists the beats of the MIDI DRUMS BIBLE that fit, best first, also beats made at half or double your speed.
- Every beat has a short audio preview with drums, then its full song and every part as MIDI files. In Chrome or Edge you drag a file from the page straight onto a track in your DAW or onto the desktop; in Safari, Firefox or on a phone you press Download.
- Only for MIDI DRUMS BIBLE buyers: they open it from the thank-you page, from the ORACLE link in their download email, or from their account (m.thegrind.studio/account, sign in with the email they bought with). If a page says the link has expired, they open ORACLE again from the email or the account.

Famous Beats Bundle (320 MIDI Beats)
- Page: https://m.thegrind.studio/famous-beats-bundle
- 320 drum grooves of famous songs, transcribed by hand and by ear, 32 volumes of 10 songs, 76 artists. File names have the volume, the BPM, the artist and the song.
- Every song in 4 folders: 01 Drum Rack Ready (one track per beat, General MIDI drum notes), 02 Multi-Track (one track per sound), 03 Single Sounds (one file per sound), 04 Audio (drum renders to hear the beat). 2,067 MIDI files in all, plus a "START HERE - How To Use" PDF.
- Kick, snare, hats and percussion. An 808 track is in only 3 files.
- Commercial license: you can use them in your music, but the MIDI files can't be resold or shared.

MIDI Drum Kit
- Page: https://m.thegrind.studio/en/midi-drum-kit
- Grind Studio's MIDI drum pack for producers, any DAW.

MIDI Drum Kit Vol.2 (480 Full Song Beats)
- 480 beats, 12 styles, 40 each: Trap, Atlanta Trap, Dark Trap, Melodic Trap, Drill, Rage and Plugg, Detroit, West Coast, Phonk, Boom Bap, RnB Trapsoul, Slow Bounce. 18,701 MIDI files.
- Each beat as a full song and an extended full song, every section (intro, verse, hook, bridge, outro, long intro, pre-hook, hook lifts, switch-up, breakdown, long outro), every drum of the verse and hook on its own, and drum-rack (GM) copies.
- None of its beats are in the MIDI Drum Kit (Vol.1), and none are in the MIDI DRUMS BIBLE.

Drunk Swing Grooves (211 MIDI Files)
- Page: https://m.thegrind.studio/drunk-swing-grooves
- J Dilla-style swing drum grooves: 10 patterns (boom bap, lofi, neo soul, jazzy hop and more) with the snare on 2 and 4 and in half-time, in 4 feels (Light, Medium, Heavy Drunk, Quintuplet Swing). 80 grooves, each as a drum-rack file and a multitrack file.
- 31 groove templates (swing and "drunk" timing to put on your own MIDI in Ableton or Logic), 20 bonus neo soul chord files, and a PDF guide.
- The snare stays exactly on the beat; hats, kicks and ghost notes are moved off the grid.

Jazz MIDI Pack
- Page: https://m.thegrind.studio/jazz-midi-pack
- 82 jazz, neo soul and lofi chord progressions (ii-V-I, turnarounds, the changes of jazz standards like Autumn Leaves, Misty, Fly Me to the Moon types, Royal Road, Just the Two of Us type and more).
- 10,496 MIDI files: every progression in 12 voicings and 8 rhythms, in every key, with bass lines (walking, two-feel, bossa nova), combo loops (chords, bass, ride), and genre loops (Lofi Hip Hop, Neo Soul, Trap Soul, Deep House). Key and BPM in the file names. A PDF guide inside.

TOP HITS MIDI Bundle
- Pages: https://m.thegrind.studio/top-hits-chords and https://m.thegrind.studio/top-hits-midi-bundle
- The chord progressions of 1,000 hit songs, transcribed by hand and by ear, from 470+ artists (pop, trap, R&B, country, EDM, Afrobeats, K-pop, Latin). File name = artist, song, BPM, key.
- Also every song in all 12 keys, and in 12 rhythms x 12 keys. Chords only: no melodies, no audio from the songs.
- The Chord Progressions Bible (150 MIDI + 258 WAV) comes in the same zip.

Things all our packs share
- Digital downloads (zip files). MIDI has no sound by itself: it plays whatever instrument or drum kit is on the track.
- Any DAW that opens .mid files: Ableton Live, FL Studio, Logic Pro, GarageBand, Studio One, Cubase, Reaper, Bitwig, Pro Tools, MPC software.
- Royalty-free for your own music, commercial releases included. The files themselves can't be resold or shared.
- 60-day quality guarantee: if a file doesn't work or the pack isn't what the page says, we fix it, and if we can't, the buyer gets a refund. Never say "money back guarantee".`;

/** The pages FACTS names, for the agent's link check. */
export const FACT_LINKS: string[] = [...new Set(FACTS.match(/https:\/\/[^\s,)]+/g) ?? [])];

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const money = (eur: number, usd: number) => `€${fmt(eur)} in Europe, $${fmt(usd)} elsewhere`;

/**
 * Every product we sell, live: each funnel as its checkout charges it right
 * now (lib/funnels.ts resolveFunnel: dashboard → Products' names and prices,
 * the launch price when one is on), and the shop's live products. Covers the
 * products FACTS has no block for. Returns the text and the pages it names
 * (allowed in replies).
 */
export async function catalogText(now = Date.now()): Promise<{ text: string; links: string[] }> {
  const links = new Set<string>();
  const lines: string[] = [];
  for (const code of codeFunnels()) {
    const f = (await resolveFunnel(code.slug).catch(() => code)) ?? code;
    // The MIDI Drum Kit's English page is /en/midi-drum-kit (lib/funnelMap.ts).
    const url = f.slug === "midi-drum-kit" ? `${KIT_HOME}/en/midi-drum-kit` : liveUrl(f.slug, PRODUCT_TYPE);
    if (!url.startsWith("http")) continue;
    links.add(url);
    const main = money(unitPrice(f.price, f.launch, "eur", now), unitPrice(f.price, f.launch, "usd", now));
    const out = [`${f.product}: ${main}, one time. Page: ${url}`];
    for (const b of offeredBumps(f)) out.push(`  - add-on on its order page: ${b.name}, ${money(b.price.eur, b.price.usd)}`);
    for (const o of f.offers ?? []) out.push(`  - offered after payment: ${o.name}, ${money(o.price.eur, o.price.usd)}`);
    lines.push(out.join("\n"));
  }
  const { data: shop } = await supabase().from("catalog").select("name, price_eur_cents, price_usd_cents").eq("status", "live").order("position");
  if (shop?.length) {
    links.add(SHOP_URL);
    lines.push(`The shop, ${SHOP_URL}:\n${shop.map((p) => `  - ${p.name}: ${money(p.price_eur_cents / 100, p.price_usd_cents / 100)}`).join("\n")}`);
  }
  return { text: lines.join("\n"), links: [...links] };
}
