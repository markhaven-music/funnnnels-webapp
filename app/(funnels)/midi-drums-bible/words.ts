import { ORDER as TOP_HITS_ORDER, THANKS as TOP_HITS_THANKS } from "../top-hits-midi-bundle/words";

// Every word of the MIDI DRUMS BIBLE pages. Marks: **bold**, ==highlight== (the yellow), "|" breaks a
// heading's line. Every claim is in ./BRIEF.md. The pack COMES OUT on December 21 (owner 2026-11-27).

export const STYLES = [
  ["Hip-hop and trap", ["Trap", "Atlanta Trap", "Dark Trap", "Melodic Trap", "Psychedelic Trap", "Pain Trap", "Memphis Trap", "Florida Trap", "Drill", "Rage and Plugg", "Detroit", "West Coast", "Boom Bap", "Slow Bounce", "New Orleans Bounce", "Phonk", "Lo-Fi", "Hyperpop"]],
  ["RnB, soul and funk", ["RnB Trapsoul", "Neo Soul", "Funk", "Disco and Nu Disco", "Synthwave", "Rock and Pop Punk"]],
  ["Latin, Afro and Caribbean", ["Reggaeton", "Dembow", "Moombahton", "Dancehall", "Reggae", "Afrobeats", "Amapiano", "Afro House", "Gqom", "Baile Funk"]],
  ["Club and electronic", ["House", "Deep House", "Tech House", "Techno", "Trance", "UK Garage", "Jersey Club", "Miami Bass and Electro", "Footwork and Juke", "Drum and Bass", "Jungle and Breaks", "Dubstep", "EDM Trap", "Future Bass"]],
] as const;

// Launch order is by use. The original four keep their existing entitlements.
export const BONUSES = [
  { id: "psalms", name: "PSALMS", kind: "New · Chord MIDI", headline: "Give the hook its own chords.",
    text: "Try Trap 01. Put the verse on a piano track, then drop the hook right after it. Add the melody and bass on their own tracks. Each of the 100 sets matches a specific BIBLE beat.",
    summary: "100 sets of verse, hook and bridge chords with separate melody and 808 MIDI." },
  { id: "swing", name: "Drunk Swing Grooves II", kind: "New · Drum MIDI", headline: "Move the hats. Leave the snare.",
    text: "Try the same drums with straight hats and with the timing from Neo Soul 05. Choose from 500 grooves in 10 styles. Each comes as one GM clip and as separate tracks.",
    summary: "500 four-bar grooves in two layouts, plus 100 timing templates." },
  { id: "oracle", name: "ORACLE", kind: "Beat finder", headline: "Find drums for your loop.",
    text: "Enter your BPM and pick a feel. ORACLE searches 1,920 beats. Listen first, then download the full MIDI arrangement or just the part you need.",
    summary: "Find a beat by tempo and feel." },
  { id: "exodus", name: "EXODUS", kind: "Hip-hop expansion", headline: "210 more hip-hop beats.",
    text: "Go from Trap to Drill to Phonk with full arrangements in 21 styles. Pull out a verse or take the whole drum track.",
    summary: "210 additional full arrangements in 21 styles." },
  { id: "revelation", name: "REVELATION", kind: "Club, Latin, Afro and more", headline: "270 more beats in 27 styles.",
    text: "Try a different pocket under the same melody. Start with Afrobeats, Amapiano or UK Garage.",
    summary: "270 additional full arrangements in 27 styles." },
  { id: "gift", name: "{gift} gift card", kind: "Shop credit", headline: "Pick your next pack.",
    text: "Look for “Add to cart” in the GRIND STUDIO shop. Apply the code from your receipt. Any unused credit stays on the card.",
    summary: "For shop packs marked “Add to cart”. Unused credit stays on the card." },
] as const;

export const LANDING = {
  // The bar on top (Cymatics' launch pages): three jumps and the way to the price.
  nav: { links: [["Hear it", "#hear"], ["Find a beat", "#oracle"], ["Bonuses", "#bonuses"], ["FAQ", "#faq"]] as [string, string][], cta: "Get the Bible" },
  hero: {
    pre: "Six bonuses · Through December 27",
    title: "Every beat you need.|==As a full song.",
    sub: "Drag a full drum track into your DAW. Get the intro, verse, hook and outro as editable MIDI in 48 styles.",
  },
  bullets: [
    "**1M+ MIDI files** across the main pack and the Vault",
    "**48 drum styles**, from trap and drill to house, Afrobeats and drum and bass",
    "**Every beat is a full song**: intro, verse, pre-hook, hook, switch-up, breakdown, build, outro",
    "**Every part on its own** too, so you build the song your way",
    "**Six launch bonuses** including PSALMS and Drunk Swing Grooves II",
    "Any DAW · Royalty-free · 60-day quality guarantee",
  ],
  gate: {
    countdown: "The pack comes out in",
    // while it is on sale: to the close, the end of December 27 in New York (owner 2026-12-24: "devi mettere il countdown sulla pagina e sulle email")
    ends: "Sales close in",
    early: "Get early access",
    earlyNote: "The list gets in at 11 AM New York, 1 hour before everyone.",
    listTitle: "On the early-access list? You get in now.",
    listField: "The email you joined the list with",
    listButton: "Let me in",
    listNote: "Everyone else gets in at 12 PM New York.",
    // After the launch week (LAUNCH.close): no button, the pack is off sale (owner 2026-12-15).
    closedTitle: "The launch week is over.",
    closedNote: "The MIDI DRUMS BIBLE is off sale. Already bought it? Your files are in your account.",
    cta: "Get the MIDI DRUMS BIBLE",
    note: "{price} one time · instant download",
    // In dollars Affirm and Klarna show at checkout (funnel.ts payLater), so the buttons say it.
    noteUsd: "{price} or pay monthly with Affirm · instant download",
  },
  // 2026-12-13 ("10x più premium", Drum Kit structure + Cymatics minimalism): the numbers, things to hear, real rolls.
  numbers: [
    ["1,206,210", "MIDI files"],
    ["48", "drum styles"],
    ["1,920", "full songs"],
  ] as [string, string][],
  hear: {
    title: "Press play.|==Hear each section.",
    // trap first (owner 2026-12-15: "la maggior parte delle persone fa beat trap quindi le demo messe così per generi
    // mettono sullo stesso piano tutti i generi"): four trap beats lead, the other styles follow.
    sub: "Each preview jumps from the intro through the outro. The notes show the hook from the MIDI file.",
    trap: "Trap",
    more: "9 more of the 48 styles",
    note: "These are MP3 previews. Drop the MIDI onto your own drum sounds.",
  },
  letter: {
    title: "Where does the verse end?",
    body: [
      "You’ve got eight bars that sound right. You copy them over, bring the melody back in and the hook still sounds like the verse.",
      "Try taking the kick out just before the hook. Let the hats answer the vocal. Bring the bass back on the downbeat.",
      "The MIDI DRUMS BIBLE gives you the whole drum arrangement. Keep the sections that work, change the sounds and move any note.",
    ],
  },
  session: {
    title: "Hear the verse|==turn into the hook.",
    sub: "Press play. Two bars in, the chords change and the melody comes in. Switch to drums only to hear what PSALMS adds.",
    note: "Trap 01 from the BIBLE with the verse, hook and hook melody from PSALMS. Both come as MIDI. Use your own instruments.",
    finder: "What’s the BPM|==of your loop?",
    try: "Try ORACLE. Put in your tempo, choose a feel and listen to three matches.",
  },
  song: {
    title: "Hear the 72-bar pack version",
    sub: "Hear all 72 bars of Trap 01, from the first kick to the outro.",
    hook: "The hook, bar 1",
    play: "Intro, verse, hook, bridge and outro.",
  },
  parts: {
    title: "Every part a song needs.",
    // playable (owner 2026-12-15: "la demo delle varie parti del beat non è interattiva non si capisce")
    sub: "Want to write your own arrangement? Take just the verse, the hook or a single transition.",
    items: [
      ["Intro", "The drums come in one at a time, so the artist has space to start."],
      ["Verse", "Simple and steady. The kick and the snare do the work, the voice sits on top."],
      ["Pre-Hook", "The drums start to build. You feel that something big is coming."],
      ["Hook", "The part people remember. More hats, more weight."],
      ["Hook lift", "After 4 or 8 bars the hook gets even bigger. Same beat, more energy."],
      ["Switch-Up", "New kick, new hats. The song feels new but it is still the same song."],
      ["Breakdown", "The drums almost stop, and you wait for them to come back."],
      ["Bridge", "The build. The roll that brings the last hook back."],
      ["Outro", "The drums leave one by one."],
    ],
  },
  inside: {
    // never "books" (owner 2026-12-15: "dont say books la gente è scema e si confonde")
    title: "Inside the MIDI DRUMS BIBLE.",
    items: [
      ["GENESIS", "The main drum arrangements in 48 styles. Each section also comes as its own MIDI file."],
      ["ORACLE", "Use this launch bonus to find a drum track by BPM and feel."],
      ["MYSTERY", "240 two-bar transitions. Open the MYSTERY folder in the main download."],
    ],
  },
  styles: {
    title: "48 drum styles.",
    sub: "Pick a style and listen to any of its 40 drum tracks.",
    // a box opens its 40 beats to hear (owner 2026-12-15)
    hint: "Tap a box to hear its 40 beats",
    count: "40 full songs",
    beat: "Beat",
    cta: "Get all 48 styles",
    close: "Close",
  },
  bonuses: {
    title: "Six bonuses|==for launch week.",
    sub: "PSALMS and Drunk Swing Grooves II just joined the pack. Already bought the BIBLE? All six are in your account.",
  },
  offer: {
    title: "Everything you get.",
    // The value stack (owner 2026-12-15: "devi far vedere meglio i prezzi value di tutto e poi sommi e aggiungi vari
    // discounts così 297 sembra una super offerta"): every line with its stated value (funnel.ts `regular`, `values`),
    // the sum struck, the launch price under it. The last two lines come with it.
    items: [
      ["MIDI DRUMS BIBLE", "1,920 full drum tracks in 48 styles, 28,800 more in the Vault and 240 MYSTERY transitions.", "glass"],
      ...BONUSES.map(b => [b.name, b.summary, b.id]),
      ["Commercial license", "Sell the music you make. You keep your royalties.", "license"],
      ["60-day quality guarantee", "Covers broken files and anything that differs from the description.", "guarantee"],
    ] as [string, string, string][],
    free: "Free",
    included: "Included",
    total: "Total value",
    today: "Launch week price",
    save: "You save {save}. Sales close at the end of December 27, New York time. Your files stay in your account.",
  },
  guarantee: {
    title: "60-day quality guarantee",
    text: "A file doesn't work, or the pack isn't what this page says? Email {email} within 60 days and we fix it. If we can't, you get a refund.",
  },
  license: {
    title: "Your beats are yours",
    text: "Royalty-free. Sell the beats you make, put them on Spotify, give them to an artist. You keep your royalties.",
  },
  faq: {
    title: "Questions",
    items: [
      ["I have MIDI Drum Kit Vol. 2. What changes?", "Vol. 2 covers 12 styles. These are different beats in 48 styles. ORACLE finds tracks by tempo and feel."],
      ["Do I have to download everything?", "Start with ORACLE in your browser. You can grab one beat or just its hook. The full pack, MIDI bonuses, Vault and MP3 previews have separate downloads."],
      ["I already bought the BIBLE. Do I get both new packs?", "Yes. Sign in with the email you used at checkout. Look for PSALMS and Drunk Swing Grooves II next to your BIBLE download. Early access counts too."],
      ["Can I buy it later?", "Sales close at the end of December 27, New York time. You keep access to your files and ORACLE in your account."],
      ["Do I need a plug-in?", "Use any DAW that imports MIDI. Assign your own sounds to the notes. ORACLE runs in your browser."],
      ["Do the sounds in the demo come with the MIDI?", "You get editable MIDI and MP3 previews. The drum sounds and piano in the examples are there so you can hear the notes."],
      ["How do I use PSALMS with Trap 01?", "At 154 BPM, load the verse and hook of Trap 01 on a drum rack. Put the matching PSALMS verse and hook on a piano track, eight bars each. Add Hook melody on a separate track when the hook starts."],
      ["Which DAWs?", "Ableton Live, FL Studio, Logic Pro, Cubase, Studio One, Reaper, Bitwig, GarageBand, MPC software and any other DAW that opens .mid files."],
      ["How do I get the files?", "After checkout, use the download button on the next page or the link in your email."],
    ],
  },
  final: { title: "Stop making loops.|==Start making songs." },
};
export type LandingWords = typeof LANDING;

// The order page: TOP HITS' template (as Drunk Swing Grooves'), this pack's list and the box.
export const ORDER = {
  ...TOP_HITS_ORDER,
  ends: "Sales close in",
  redbar: "**{price} one time**", // then the countdown to the close (EndsIn.tsx)
  summaryTitle: "MIDI DRUMS BIBLE",
  completeTitle: "Complete your order",
  bullets: [
    "Full arrangements and individual MIDI parts",
    "GENESIS and 240 MYSTERY transitions",
    "6 bonuses including PSALMS and Drunk Swing Grooves II",
    "ORACLE beat finder, EXODUS and REVELATION",
    "Royalty-free use in your music",
    "60-day quality guarantee",
  ],
  reviews: [] as { quote: string; name: string; role: string }[],
  // Under the payment logos, in dollars only (Affirm and Klarna are tabs at checkout, funnel.ts payLater).
  payLater: "Want to pay monthly? Pick **Affirm** or **Klarna** under Payment.",
  guarantee: {
    title: "60-day quality guarantee",
    text: "If a file doesn’t work or differs from the description, email {email} within {days} days. We’ll fix it or refund you if we can’t.",
  },
  payments: {
    title: "Check your total",
    text: "Open the order summary to check the price and any extras you selected before you pay.",
  },
  form: {
    ...TOP_HITS_ORDER.form,
    step1: "Your details", step2: "Payment", firstName: "First name", lastName: "Last name",
    toStep2: "Continue to payment", payInfo: "Payment method", paypal: "PayPal",
    summary: "Order summary", pay: "GET THE MIDI DRUMS BIBLE", paySub: "Get instant access",
    paypalNote: "After you click **GET THE MIDI DRUMS BIBLE**, finish paying on PayPal. You’ll come back here for your download.",
  },
  bumps: {
    "top-hits-2": ["320 MIDI chord progressions from Billboard hits, 2000–2025. PSALMS is already included with your BIBLE."],
    box: ["Printed case and USB with the pack and exclusive MIDI hooks and drums. Ships from the US in early January. 10 boxes at launch. Import fees may apply outside the US."],
  } as Record<string, string[]>,
};
export type OrderWords = typeof ORDER;

export const THANKS = TOP_HITS_THANKS;
