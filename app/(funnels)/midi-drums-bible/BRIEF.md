# MIDI DRUMS BIBLE: product brief

Every claim on the pages must be in this file. Rules: `.claude/skills/grind-funnel-page`. Launch model: Cymatics
("we're modeling it after them", owner 2026-11-29; playbook https://claude.ai/artifact/JtzmqQ1m3biANGeKvBz1N3).

## Evergreen launch · built 2026-12-28, not live until the owner says yes

Owner, 2026-12-28: "voglio che questo lancio diventi evergreen e ogni vendita deve vedere lo stesso identico lancio, però ogni persona vede il suo lancio", and a last call 30 minutes before the close ("non si deve mandare un'altra email tipo urgente?").

- Who: every contact who joins the list from `BIBLE_EVERGREEN_SINCE` on, subscribed, not a buyer of the pack. Nobody from before (the December launch) is added. Switch: `BIBLE_EVERGREEN` = on | dry | off (off by default), table `bible_evergreen` (db/bible-evergreen.sql).
- One person's launch (`evergreen.ts`): video 1 at the first 11 AM New York at least 20 h after joining (day 0), the pack opens for them at 12 PM New York on day 7, their deadline is midnight New York at the end of day 13. Same offer as the launch: 297, the pack and the 6 bonuses, the gift card (issued for an order inside their window, lib/gift.ts).
- Emails (`evergreen-emails.ts`, 17): the December emails in order, as one story: video 1, EXODUS sample, video 2, REVELATION sample, video 3, ORACLE + gift card + PSALMS + Drunk Swing Grooves II, tips, "dropping today", out now, then the launch-week emails, "bad news", "7 hours", "3 hours" and the new "30 minutes". Left out: the Famous Beats bonus and its fix, the Collector Box, the early-access hour and list, texts, any guarantee or refund. Every launch-week email carries the person's own countdown.
- Deadline: every link of those emails carries a signed token (`?eg=`, lib/bibleEvergreen.ts) that the sales page keeps in a cookie: before their opening the page shows their countdown, then the button and the countdown to their close, then "off sale". The page's "December 27" becomes their last day. The order page and the checkout APIs accept the token, or the address the emails went to, and nothing else (lib/bibleGate.ts). The free videos show their own dates; video 4 (its voice names Dec 27) is never shown, its step is the sales page.
- Visitors without a token see the page as it is now: off sale.
- Test: `POST /api/bible-evergreen/test {to, step?, phase?: "open"}` (admin) sends the emails to one address; `node --test tools/bible-evergreen.test.mjs`.

## Six-bonus launch update · 2026-12-23, live from 2026-12-24

Owner, 2026-12-23, “6 bonus ora, THE ARK e ARSENAL dopo la revisione audio”. This decision supersedes the older four-bonus offer and its video below. Publishing approved by the owner on 2026-12-24 ("Sì, procedi").

- Countdown to the close (owner, 2026-12-24: "devi mettere il countdown sulla pagina e sulle email"): `LAUNCH.close`, the real end of sales. On the sales page above the first, the offer's and the last button (`BuyGate.tsx` `clock`), in the order page's top strip (`EndsIn.tsx`), and in every launch email still to go out (`[countdown: bible]`, `lib/emailClock.ts`).
- Value stack restored 2026-12-24: the pack 497, PSALMS 27, Drunk Swing Grooves II 27 (what one of our single packs costs), ORACLE 47, EXODUS 97, REVELATION 97, gift card 25: total 817, price 297, saving 520.
- PSALMS, 2026-12-24: the chord names in `Chord charts.csv` and the MIDI markers were checked against the notes of all 2,400 chords; 43 files corrected. The box of Drunk Swing Grooves II says MIDI GROOVES: there is no "engine" in it.
- No guarantee and no refund in the launch emails (owner, 2026-12-24: "Don't incentivize people to refund"); the guarantee stays on the site.

- One payment of 297. The pack goes off sale at the end of December 27 New York time (2026-12-28 05:00 UTC). Access stays with all launch buyers, including early access. Keep the 60-day quality guarantee. Keep ad settings unchanged.
- Display six bonuses in this order. PSALMS, Drunk Swing Grooves II, ORACLE, EXODUS, REVELATION and the gift card. The original four retain the same keys, awards and eligibility. Use the existing gift card once. The shop prices are USD or EUR, so show $25 for USD and €25 otherwise, with a shop currency note where needed.
- PSALMS has 100 sets each linked by style and number to a specific BIBLE beat. Each contains six eight-bar parts, all MIDI. Verse, hook and bridge chords, hook melody, hook 808 and bridge 808. Chord charts.csv and MIDI markers show the chords. Trap 01 is in C minor at 154 BPM. The first demo uses only the BIBLE drum MIDI for the verse and hook, with those PSALMS chords and the hook melody. It starts six bars into the verse. Piano is sampled and re-pitched from Salamander Grand Piano by Alexander Holm (CC BY 3.0).
- Drunk Swing Grooves II is a new library with 500 four-bar grooves in ten styles and five feels. GM and multitrack are alternate layouts, with 100 additional two-bar timing templates. Neo Soul 05 at 80 BPM is Heavy Drunk. The A/B compares the as-delivered performance with a copy in which only the hats were quantized to sixteenths. Both sides use the same recorded sounds from the BIBLE preview kits and the same gain. There are no sound downloads, software or plug-ins promised in these two bonuses. ORACLE stays the browser beat finder.
- 2026-12-27. The owner closed sales of the Collector Box. Show “No longer available” at checkout. Keep shipping and order access for existing buyers. TOP HITS Vol. 2 was removed from new BIBLE checkouts. Preserve existing orders and downloads. The box is never promoted on the sales page or in launch emails. Don't advertise a new ZIP on the USB. The new files are separate account downloads.
- Before activation, verify both versioned private objects in funnel.ts against the release manifest, then authenticate as an existing buyer and verify the downloads. Announce only when access works. Adjust the still-unsent launch emails in place. The archive and earlier launch planning below are historical records.

## Decisions (the owner's words)
- 2026-11-22: "proviamo 297 come prezzo": €297 / $297, one time.
- 2026-11-22: name "MIDI DRUMS BIBLE" ("Ci sta"). Inside: GENESIS = the beats, ORACLE = finds the right beat for
  your song (by speed and feeling), MYSTERY = 240 two-bar transitions, 5 in each style, with GM and separate-parts MIDI and MP3 previews.
- 2026-11-22: "vorrei provare 1M": over one million MIDI files (the Vault).
- 2026-11-22: Collector Box, "57 €": a printed box with a USB stick, the whole pack plus secret hooks and secret MIDI
  drums only on the stick ("USB fisica piena di Hooks e MIDI Drums Segrete"). Shipped.
- 2026-12-12, "Yes, both": Affirm + Klarna on the order page (instalments, tabs next to the card, USD only; Affirm added the same day after "se cymatics usano affirm ci sarà un motivo no?") and a TOP HITS MIDI Bundle Vol. 2 add-on at €27: 320 chord progressions of Billboard hits 2000-2025 (most present: Taylor Swift, Lady Gaga, Kelly Clarkson, Rihanna, Coldplay, Bruno Mars), in no other pack, each checked against the record. No upsell (Cymatics has none at launch).
- 2026-12-13: "manca la pagina fatta bene modeled after the MIDI Drum Kit page with all the images", "deve essere 10x
  volte piu premium", "a mix of that but with a Cymatics aesthetic and minimalism", "aspè no voglio box 3d". The sales
  page now shows the pack's own files: the numbers (1,206,210 MIDI, 48 styles, 1,920 full songs), beat 1 of ten
  styles with its preview MP3 (the pack's 4. MP3 Previews: a tour of the song, intro, verse, hook, the Bridge's build,
  hook, outro, 40 to 76 seconds, played with drum sounds) and its hook's roll, Trap beat 1's full song as a roll with
  its parts, every part of that beat as its own file and roll (Intro, Verse, Pre-Hook, Hook, Hook lift after 4,
  Switch-Up, Breakdown, Bridge, Outro), flat covers for the books and bonuses (no 3D boxes), EXODUS and REVELATION
  beat 1 of three styles each to play. All made by tools/bible_page_art.py → public/funnels/midi-drums-bible/v2.
- 2026-11-29: "do less like 10": 10 paid boxes are available in total (server-enforced, lib/bibleGate.ts).
- 2026-11-27: "on december 21 THE PACK COMES OUT", hype it to the max; never "I'll show you".
- The list gets in at 11 AM New York (16:00 UTC), everyone at 12 PM New York (17:00 UTC), Dec 21, 2026
  (app/free/bible/launch.ts). Launch week ends Dec 27 at midnight New York (Dec 28 05:00 UTC): the box ends then.
- 2026-12-08: bonuses, Cymatics' numbered stack ("servono i bonus… stiamo modellando esattamente after cymatics").
  The first stack (Famous Beats, Drunk Swing Grooves, EXPLORER, Drum Loops, Chord Progressions Bible, ORACLE) was
  replaced on 2026-12-11 by the stack the scheduled launch emails promise:
  #1 EXODUS, #2 REVELATION, #3 ORACLE (its own page, /midi-drums-bible/oracle). Launch week only (to Dec 27 midnight
  New York, Dec 28 05:00 UTC). Zips: funnel.ts files/includes (R2 midi-drums-bible/EXODUS.zip, REVELATION.zip).
- EXODUS: 210 hip-hop beats that never came out, 21 styles, 10 beats each (Trap, Atlanta Trap, Dark Trap, Melodic
  Trap, Psychedelic Trap, Pain Trap, Memphis Trap, Florida Trap, Slow Bounce, Drill, Rage and Plugg, Hyperpop,
  Detroit, West Coast, Phonk, Boom Bap, Lo-Fi, RnB Trapsoul, New Orleans Bounce, Miami Bass and Electro, Jersey
  Club). 8,167 MIDI files + 210 MP3 previews.
- REVELATION: 270 beats that never came out, the other 27 styles, 10 beats each (Reggaeton, Dembow, Moombahton,
  Dancehall, Reggae, Baile Funk, Afrobeats, Amapiano, Gqom, House, Deep House, Tech House, Afro House, Disco and Nu
  Disco, Techno, Trance, UK Garage, Footwork and Juke, Drum and Bass, Jungle and Breaks, Dubstep, EDM Trap, Future
  Bass, Synthwave, Funk, Neo Soul, Rock and Pop Punk). 10,360 MIDI files + 270 MP3 previews.
- Both: every beat is a full song, part by part, in MIDI, the same folder as the Bible's beats. They are the
  engine's beats 681-690 of each style (the Bible is 1-40, the Vault 41-640, MIDI Drum Kit Vol.2 641-680), each
  full song checked against all 680 earlier songs of its style: 0 repeats, 480 different songs. "It is in no other
  pack" is true. Built by ~/Desktop/MIDI Drum Kit 2 Tools/bonus.py; T7 02. All products/20. EXODUS…, 21. REVELATION….
- Free samplers (the emails of Dec 13 and Dec 17 link them): /free/download/exodus-sampler (Trap, Drill, Boom Bap,
  Phonk, Jersey Club, West Coast) and /free/download/revelation-sampler (Reggaeton, Afrobeats, Amapiano, House, UK
  Garage, Drum and Bass): Beat 1 of each style, whole folder + MP3 (app/free/packs.ts, R2 free/…).
- Hero video: launch video 1 (Wistia nl6o2a0jlc) until 2026-12-21 16:00 UTC (the list time), then video 4 "It is
  out" v2 (lq12tp0znn, 2:13, owner 2026-12-15 "Sì, rifallo": EXODUS 210 beats, REVELATION 270, ORACLE, bonus four
  = the gift card "twenty-five euros to spend in our shop, or twenty-five dollars if you pay in dollars", no
  Collector Box, the four bonuses end Dec 27 midnight New York; v1 olwag9yq77 said three bonuses and named the 10
  boxes, still in Wistia, unused), switched at render time (funnel.ts heroVideo). Script
  ~/Desktop/MIDI Drum Kit 2 Tools/launch/video4-voice.md (v1 kept as video4-voice.v1.md), voice folder
  /Volumes/T7/builds/bible-video4-v2, poster = the frame at 69.7 s (v2/vsl-<id>-640/960.webp, also Wistia's still).
- 2026-12-08: a VST bonus asked about; advised against for Dec 21 (no own plugin, signing, two platforms).
- 2026-11-22 + 2026-12-11 ("yes we need beats 70 to 90"): trap is also written slow. 71 of the pack's trap beats
  (and 1,066 in the Vault, 12 in EXODUS) are written full-time at 70 to 90 bpm: snare or clap on 2 and 4, hats in
  32nds. Same notes at the same moments as the half-time beat at 140-180, so every section has half the bars (verse
  4 bars, full song 36 or 40). Per style in the pack: Trap, Melodic Trap, Pain Trap 10 each, RnB Trapsoul 8, Atlanta
  Trap 8, Dark Trap 6, Florida Trap 6, Psychedelic Trap 5, Memphis Trap 4, Rage and Plugg 4 (mdk2.py SLOW, from the
  17 under-100 bpm songs of the owner's Famous Beats transcriptions). The rest of those styles stays half-time
  (Trap 120 to 164). Phonk, Slow Bounce, Drill unchanged. Beats the launch videos play (Trap 1, 8, 14, 37, Pain
  Trap 1) and MIDI Drum Kit Vol.2 stay as they were.
- Guarantee: 60-day quality guarantee, never "money back" (memory never-money-back).
- No reviews on the page: none exist for this product, none invented.

## The product (~/Desktop/MIDI Drum Kit 2 Tools, mdk2.py)
- 48 drum styles: Trap, Drill, Rage and Plugg, Jersey Club, Detroit, West Coast, Boom Bap, RnB Trapsoul, UK Garage,
  Reggaeton, Afrobeats, Lo-Fi, Hyperpop, New Orleans Bounce, Miami Bass and Electro, Dancehall, Moombahton, Dembow,
  Atlanta Trap, Dark Trap, Melodic Trap, Psychedelic Trap, Pain Trap, Memphis Trap, Florida Trap, Slow Bounce, House,
  Deep House, Tech House, Afro House, Amapiano, Disco and Nu Disco, Gqom, Techno, Trance, Drum and Bass, Jungle and
  Breaks, Dubstep, EDM Trap, Future Bass, Footwork and Juke, Baile Funk, Synthwave, Funk, Rock and Pop Punk, Neo Soul,
  Reggae, Phonk.
- Every beat comes as a full song, part by part, in MIDI: Intro, Verse, Hook, Bridge, Outro, plus Intro Long,
  Pre-Hook, Hook (lift after 4 / after 8), Switch-Up, Breakdown, Outro Long. A full-song file (e.g. 72 bars for
  Trap beat 1: I V V H V V H B H O) and every part on its own, drum-rack and GM versions. Slow trap beats
  (70-90 bpm, full-time) have half the bars: 36 or 40 in the full song.
- Trap beat 1 hook, bar 1 (shown on the page): kick 1 and 13, snare + clap 9, closed hats every 8th, open hats 5 and
  13, 808 1 and 13 (16 steps).
- Any DAW (MIDI). Royalty-free.
- Launch release verified 2026-12-20, Studio 1.3.0 USB 2. The core library has 93,662 MIDI in the main pack
  and 1,112,548 MIDI in the Vault (1,920 and 28,800 beats). The 1,206,210 count excludes MYSTERY and bonuses.
  The main ZIP (104 MB) includes MYSTERY immediately, plus 6 Vault ZIPs (4A and 4B for Club and Rave)
  and 5 preview ZIPs (1,920 MP3s). EXODUS and REVELATION are two more ZIPs. All 14 plus both free samplers
  and the extracted ORACLE media live under the immutable R2 prefix midi-drums-bible/20261220/.
  Launch buyers get ORACLE in their browser. This release has no desktop installer, WAV kits or Hook Collection.
- 2026-12-20, owner: "sì ma gli sms li voglio usare". Email remains the access channel. Optional Twilio
  launch alerts require a fresh, separate opt-in. Existing members can enter their signup email during the early hour.
  The early link credential lives in the scheduled email. Only its digest belongs in source control.
  All four video pages point to the sales page once early access starts. Video 4 opens publicly at noon New York.
- Gift card applies in the cart on shop items marked “Add to cart”. Any unused credit remains on the card.

## Launch access and fulfillment
- Sales close at LAUNCH.close. Preserve includes and existing buyers’ access to all six bonuses after closing.
- ORACLE (bonus #3) is built (2026-12-11, ./oracle, its README.md): speed (type or tap, half and double speed too),
  then one of 10 feelings, then the pack's beats that fit with an MP3 preview, drag out (Chrome, Edge) or Download.
  Buyers only (the order, as the download route), the files from R2 `midi-drums-bible/20261220/pack/`. Every pack owner gets
  it, also after the launch week: if it should close with the other bonuses, gate it on the order date.
- 2026-12-19, owner: "don't push the box that's not what cymatics does", then "ho detto toglilo dalle email, non pusharlo
  troppo. È solo un order bump": the Collector Box stays on sale as an order bump on the checkout (10, ships early
  January), but no email pushes it: it is out of the Dec 19, 20, 21 and 27 launch emails and the Dec 26 "the last boxes"
  email is back to draft (the email part of db/midi-drums-bible-no-box.sql, run that day; the boxCap 0 part was undone).
- The Collector Box (2026-12-14, owner "Prepare it"): made and shipped by TrepStar (US, USB on demand, no minimum, no
  setup fee): 16 GB stick printed with tools/bible_box_art.py's logo, in an Amaray case with its wrap and inside panel,
  $20.19 a box in the US and $31.45 abroad, USPS shipping included, made 1 business day after the order. ~80% of
  GRIND buyers are in the US. Ships in early January (page, order form, FAQ, thank-you form, support FACTS say so).
  Shipping from Krakow was ruled out: Poczta Polska takes no goods parcels to the US since Aug 2025, couriers cost
  35-60 EUR + duty a box. On the stick (tools/bible_usb.mjs builds it and the zip TrepStar loads): the pack's 12 zips,
  EXODUS, REVELATION, READ ME and SECRET (Secret USB.zip: 40 beats in 8 styles that are in no pack, 40 hooks).
  Still the owner's: the TrepStar account, card, artwork proof, and placing each box order (bible_boxes has the
  addresses; support@ gets each one).
- The price after the launch week is not decided: the page keeps €297.

- 2026-12-13, owner: "voglio che il lancio converta bene senza intoppi". Launch rehearsal on Preview deploys with a test clock (`BIBLE_TEST_NOW`, app/free/bible/launch.ts `testNow`, never read in production): list hour gate, public hour, a paid Stripe test order ($381: pack + box + TOP HITS 2), thank-you, box address, receipt email, all 14 zips in R2. Changes from it: the list's 16:00 email link carries `?k=<LAUNCH.earlyKey>` and lets that browser in without typing the email; a Collector Box order's receipt email and account have "Your Collector Box: tell us where to ship it" (back to the thank-you form, `#box`); ORACLE's button says "Open", not "Download"; the launch-week emails from 17:00 UTC on skip `buyer-midi-drums-bible`. Preview has no R2 keys (downloads answer 503 there) and no SES.
- 2026-12-15, owner: "the collector box is only on the order bump page" (before: "collector box è a parte dovrebbe essere
  un order bump", "dovrebbe essere an actual box non l'usb"). The sales page no longer shows or names the Collector Box
  (its section and its two FAQ lines are gone); it is sold on the order page only, as the add-on, with the case as a
  render (`v3/collector-360.webp`). The order summary shows the glass box. On the `bible-brand` branch, not live yet.

- 2026-12-15, owner: "€25 sullo shop", then "la gift card è un bonus": launch bonus #4, launch week only (no card is made for an order after Dec 28 05:00 UTC, `lib/gift.ts` `issuing`). A launch-week buyer of the pack gets a gift card worth 25 in the currency they paid in (€25, $25, £25, CHF 25) to spend in the shop (m.thegrind.studio/shop), lib/gift.ts, db/gift-cards.sql. One card per order (the pack's own order, not an upsell), code BIBLE-XXXX-XXXX, issued when the order is recorded. The buyer finds it on the thank-you page ("Your {sign}25 gift card", "Pick any pack in the shop. It is on us.", the code, "Spend it in the shop" → /shop/cart?gift=CODE), in the receipt email and in the account. In the cart: "Gift card code" + Apply under the total; a cart the card covers is free ("Get my downloads"), otherwise the rest is paid by card or PayPal, and what is not spent stays on the card. The shop sells in € and $ only, so a £ or CHF card takes 25 off in the shop's currency. No expiry date has been decided, and none is stated anywhere. The thank-you page's pictures are `public/funnels/midi-drums-bible/v3/gift-{eur,usd,gbp,chf}-{480,240}.webp` (480×361).

- 2026-12-15, owner, asked for the value stack's numbers, the USB and the T7: "Decidi tu". Decided:
  - **Value stack** ("offer stack devi far vedere meglio i prezzi value di tutto e poi sommi e aggiungi vari discounts
    così 297 sembra una super offerta"): the offer lists the pack at €497, EXODUS €97, REVELATION €97, ORACLE €47, the
    gift card €25 (bonuses struck, "Free"), total value €763 struck, "Launch week price" €297, "You save €466. After
    December 27 the 4 bonuses are gone and the pack is €497." Same numbers in $ (`funnel.ts` `regular`, `values`).
    ~~These are the prices from December 28~~ **Corrected the same evening by the owner: "no dopo il pack viene tolto
    e inizia evergreen solo per nuovi acquisti".** When the launch week closes (Dec 28 05:00 UTC) the pack comes off
    sale; it does not go to 497 and the bonuses are not sold in the shop. Afterwards it is sold only in an evergreen
    launch for new buyers (not built; price and bonuses not decided). The 497 / 97 / 97 / 47 are stated values. The
    page line is "You save €466. After December 27 the pack comes off sale and the 4 bonuses are gone." and the FAQ
    "Can I buy it later?" answers "No." (owner, asked whether to say it on the page and in the Dec 27/28 emails: "Sì,
    scrivilo"). It closes by itself at LAUNCH.close: the buttons turn into "The launch week is over. The MIDI DRUMS
    BIBLE is off sale.", the order page sends back to the sales page and the checkout APIs refuse (15 minutes of
    grace for a buyer already paying, lib/bibleGate.ts). Never write a later price for the
    pack, on a page, in an email, in a video or in support FACTS.
  - **USB**: stays inside the Collector Box (the €57 add-on on the order page). No free stick for the first 10 orders
    (it would cost €35 to €60 a stick plus duty, need every buyer's address, and undercut the box).
  - **Trap first** ("la maggior parte delle persone fa beat trap"): "Press play" opens with four trap beats (1 to 4),
    then "9 more of the 48 styles".
  - **Parts you can play** ("la demo delle varie parti del beat non è interattiva"): each of the nine parts of Trap
    beat 1 has a play button and a playhead on its roll (`tools/bible_page_demos.py`, rendered with the pack's kit).
  - **Drum and Bass demo** ("togli il basso da drum and bass demo"): the page's preview is rendered again without its
    bass row. The pack's own preview and MIDI still have it.

## Button colors (2026-12-20)

Restore the original gold glass buttons on the BIBLE landing page and the shared orange checkout buttons.
Keep the green accents from December 19 on the countdown, checkmarks, highlights and progress indicators.
