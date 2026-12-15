import { ORDER as TOP_HITS_ORDER, THANKS as TOP_HITS_THANKS } from "../top-hits-midi-bundle/words";

// Every word of the MIDI DRUMS BIBLE pages. Marks: **bold**, ==highlight== (the yellow), "|" breaks a
// heading's line. Every claim is in ./BRIEF.md. The pack COMES OUT on December 21 (owner 2026-11-27).

export const STYLES = [
  ["Hip-hop and trap", ["Trap", "Atlanta Trap", "Dark Trap", "Melodic Trap", "Psychedelic Trap", "Pain Trap", "Memphis Trap", "Florida Trap", "Drill", "Rage and Plugg", "Detroit", "West Coast", "Boom Bap", "Slow Bounce", "New Orleans Bounce", "Phonk", "Lo-Fi", "Hyperpop"]],
  ["RnB, soul and funk", ["RnB Trapsoul", "Neo Soul", "Funk", "Disco and Nu Disco", "Synthwave", "Rock and Pop Punk"]],
  ["Latin, Afro and Caribbean", ["Reggaeton", "Dembow", "Moombahton", "Dancehall", "Reggae", "Afrobeats", "Amapiano", "Afro House", "Gqom", "Baile Funk"]],
  ["Club and electronic", ["House", "Deep House", "Tech House", "Techno", "Trance", "UK Garage", "Jersey Club", "Miami Bass and Electro", "Footwork and Juke", "Drum and Bass", "Jungle and Breaks", "Dubstep", "EDM Trap", "Future Bass"]],
] as const;

export const LANDING = {
  // The bar on top (Cymatics' launch pages): three jumps and the way to the price.
  nav: { links: [["Hear it", "#hear"], ["Bonuses", "#bonuses"], ["FAQ", "#faq"]] as [string, string][], cta: "Get the Bible" },
  hero: {
    pre: "Comes out December 21",
    title: "Every beat you need.|==As a full song.",
    sub: "The biggest drum pack we ever made. 48 drum styles, and every beat comes as a full song, part by part, in MIDI: intro, verse, hook, switch-up, outro. You drop it in your DAW and the drums of your song are done.",
  },
  bullets: [
    "**48 drum styles**, from trap and drill to house, Afrobeats and drum and bass",
    "**Every beat is a full song**: intro, verse, pre-hook, hook, switch-up, breakdown, build, outro",
    "**Every part on its own** too, so you build the song your way",
    "**Over one million MIDI files**",
    "Any DAW. Royalty-free. 60-day quality guarantee",
  ],
  gate: {
    countdown: "The pack comes out in",
    early: "Get early access",
    earlyNote: "The list gets in at 11 AM New York, 1 hour before everyone.",
    listTitle: "On the early-access list? You get in now.",
    listField: "The email you joined the list with",
    listButton: "Let me in",
    listNote: "Everyone else gets in at 12 PM New York.",
    // After the launch week (LAUNCH.close): no button, the pack is off sale (owner 2026-12-15).
    closedTitle: "The launch week is over.",
    closedNote: "The MIDI DRUMS BIBLE is off sale.",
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
    title: "Press play.|==Hear a whole song.",
    // trap first (owner 2026-12-15: "la maggior parte delle persone fa beat trap quindi le demo messe così per generi
    // mettono sullo stesso piano tutti i generi"): four trap beats lead, the other styles follow.
    sub: "Four trap beats first, then beat 1 of nine other styles, as they come in the pack. Each preview runs from the intro to the outro, so you hear the drums change part by part. The roll is the hook, the real MIDI file.",
    trap: "Trap",
    more: "9 more of the 48 styles",
    note: "Previews played with drum sounds. The pack is MIDI: you play it with your own drums.",
  },
  letter: {
    title: "You know this night.",
    body: [
      "You find a loop you love. Eight bars. The drums hit, the melody hits, you play it again and again.",
      "Then you try to make it a song and nothing happens. You copy the loop, you mute the kick, you add a crash. It still sounds like the same eight bars for three minutes.",
      "So you save it in a folder with a hundred other loops that never became anything.",
      "The records you love are not loops. The intro pulls you in, the verse leaves room for the voice, the hook hits harder, and right when you get used to it, the beat switches.",
      "The top producers know how to do that with the drums. Most producers never learn it, and that is why big artists never message them.",
      "I made this pack so you never stay stuck on eight bars again.",
    ],
  },
  song: {
    title: "One beat.|==The whole song.",
    sub: "Trap, beat 1 of the pack. This is the full song file, part by part, 72 bars. Every beat in every style comes like this.",
    hook: "The hook, bar 1",
    play: "Hear it: intro, verse, hook, the build, hook, outro.",
  },
  parts: {
    title: "Every part a song needs.",
    // playable (owner 2026-12-15: "la demo delle varie parti del beat non è interattiva non si capisce")
    sub: "The same beat, every part as its own file. Press play on each one.",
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
      ["GENESIS", "The beats. 48 styles, and every beat is a full song, part by part, in MIDI. Over one million MIDI files in total."],
      ["ORACLE", "You tell it the speed and the feeling of your song, and it gives you the beats that fit. No more scrolling for an hour."],
      ["MYSTERY", "A hidden folder. It opens at the end."],
    ],
  },
  styles: {
    title: "48 drum styles.",
    sub: "The groove, the tempo and the parts of each style, built from how the records in that style are made.",
    // a box opens its 40 beats to hear (owner 2026-12-15)
    hint: "Tap a box to hear its 40 beats",
    count: "40 full songs",
    beat: "Beat",
    cta: "Get all 48 styles",
    close: "Close",
  },
  // owner 2026-12-15: "la gift card è un bonus", "spiega meglio cosa sono i bonus nn si capisce": each bonus says what
  // it is in plain words under its name. {gift} = 25 in the visitor's currency.
  // [number, name, what it is, text, link]
  bonuses: {
    title: "4 bonuses.|==Launch week only.",
    sub: "Buy the MIDI DRUMS BIBLE before December 27 at midnight New York and these 4 come with it, free. After that they are gone.",
    items: [
      ["Bonus #1", "EXODUS", "210 more hip-hop beats", "A second pack, only hip-hop. 210 beats that are not in the BIBLE and not in any other pack: trap, drill, boom bap, phonk, Jersey club and 16 more styles, 10 beats each. Every beat is a full song, part by part, in MIDI. When you have used your favourite beats, you open this one.", ""],
      ["Bonus #2", "REVELATION", "270 more beats in 27 other styles", "A third pack, for everything that is not hip-hop: reggaeton, Afrobeats, amapiano, house, UK garage, techno, drum and bass and 20 more styles, 10 beats each. Not in the BIBLE, not in any other pack. An artist asks you for an Afrobeats song and you already have the drums.", ""],
      ["Bonus #3", "ORACLE", "The beat finder", "A page that finds the right beat for you. You type the speed of your song, you pick the feeling (sad, summer, club) and it shows you the beats in the pack that fit. You press play and you drag the MIDI onto your track. It opens in your browser, nothing to install. No more scrolling through folders for an hour.", "/midi-drums-bible/oracle"],
      ["Bonus #4", "GIFT CARD", "{gift} to spend in the shop", "A gift card for the Grind Studio shop. You get your code right after you pay, and in your email. Pick any pack in the shop and it takes {gift} off the price. A pack that costs less is yours for nothing.", ""],
    ] as [string, string, string, string, string][],
    value: "{price} value",
    hear: "Beat 1 of three of its styles, intro to outro:",
    oracle: "See how ORACLE works",
  },
  offer: {
    title: "Everything you get.",
    // The value stack (owner 2026-12-15: "devi far vedere meglio i prezzi value di tutto e poi sommi e aggiungi vari
    // discounts così 297 sembra una super offerta"): every line with its stated value (funnel.ts
    // `regular`, `values`; not a later price: after the launch week the pack comes off sale), the sum struck, the launch price under it. [name, text, value key]; "" = it comes with it.
    items: [
      ["MIDI DRUMS BIBLE", "GENESIS: 48 drum styles, every beat a full song, part by part, in MIDI. The hidden MYSTERY folder. Over one million MIDI files, drum-rack and GM versions, any DAW", "pack"],
      ["Bonus #1: EXODUS", "210 more hip-hop beats", "exodus"],
      ["Bonus #2: REVELATION", "270 more beats in 27 other styles", "revelation"],
      ["Bonus #3: ORACLE", "The right beat for your song, by speed and feeling", "oracle"],
      ["Bonus #4: Gift card", "{gift} to spend in the shop", "gift"],
      // owner 2026-12-15: "anche la card commercial license"; the words are the license section's
      ["Commercial license", "Royalty-free. You keep 100% of the money", ""],
      ["60-day quality guarantee", "On every file", ""],
    ] as [string, string, string][],
    free: "Free",
    included: "Included",
    total: "Total value",
    today: "Launch week price",
    save: "You save {save}. After December 27 the pack comes off sale and the 4 bonuses are gone.",
  },
  guarantee: {
    title: "60-day quality guarantee",
    text: "A file doesn't work, or the pack isn't what this page says? Email {email} within 60 days and we fix it. If we can't, you get a refund.",
  },
  license: {
    title: "Your beats are yours",
    text: "Royalty-free. Sell the beats you make, put them on Spotify, give them to an artist. You keep 100% of the money.",
  },
  faq: {
    title: "Questions",
    items: [
      ["When does it come out?", "December 21, 2026. The early-access list gets in at 11 AM New York (5 PM in Italy). Everyone else at 12 PM New York."],
      ["How do I get in first?", "Join the early-access list. At 11 AM New York you get a text and an email with the link, and on this page you type the email you joined with."],
      ["Can I buy it later?", "No. On December 27 at midnight New York the pack comes off sale, and the 4 bonuses and the launch price go with it."],
      ["Do the files come with drum sounds?", "No. They are MIDI: you play them with your own drums, in any DAW that opens .mid files."],
      ["Which DAWs?", "Ableton Live, FL Studio, Logic Pro, Cubase, Studio One, Reaper, Bitwig, GarageBand, MPC software and any other DAW that opens .mid files."],
      ["How do I get the files?", "Right after you pay: a download button on the next page and a link by email."],
    ],
  },
  final: { title: "Stop making loops.|==Start making songs." },
};
export type LandingWords = typeof LANDING;

// The order page: TOP HITS' template (as Drunk Swing Grooves'), this pack's list and the box.
export const ORDER = {
  ...TOP_HITS_ORDER,
  redbar: "**Launch week:** the Collector Box is only for the first 10 buyers",
  bullets: [
    "48 drum styles",
    "Every beat a full song, part by part, in MIDI",
    "Every part on its own: intro, verse, hook, switch-up, outro",
    "GENESIS, ORACLE and MYSTERY",
    "Over one million MIDI files",
    "4 launch bonuses: EXODUS (210 hip-hop beats), REVELATION (270 beats), ORACLE and a gift card for the shop",
    "Drum-rack and GM versions, any DAW",
    "Royalty-free",
    "60-day quality guarantee",
  ],
  reviews: [] as { quote: string; name: string; role: string }[],
  // Under the payment logos, in dollars only (Affirm and Klarna are tabs at checkout, funnel.ts payLater).
  payLater: "Want to pay monthly? Pick **Affirm** or **Klarna** under Payment.",
  guarantee: {
    title: "60-Day Quality Guarantee",
    text: "A file doesn't work, or the pack isn't what the page says? Email {email} within {days} days and we fix it. If we can't, you get a refund.",
  },
  form: { ...TOP_HITS_ORDER.form, pay: "GET THE MIDI DRUMS BIBLE", paypalNote: "After you click **GET THE MIDI DRUMS BIBLE** below, you finish paying on PayPal's secure page, then come straight back to your download." },
  bumps: {
    box: [
      "The **Collector Box**: a printed box with a USB stick, shipped to your door in early January. On the stick: the whole pack, plus **secret hooks and secret MIDI drums** that are not in the download. **Only 10 exist.**",
    ],
    "top-hits-2": [
      "Your drums will sound like a record. Make the chords sound like one too. **320 chord progressions from real hits** of the last 25 years: Taylor Swift, Rihanna, Coldplay, Bruno Mars, Lady Gaga and more. Every one checked against the song. Put one over a BIBLE beat and you hear the start of a hit in a minute. **None of them is in TOP HITS Vol. 1.**",
    ],
  } as Record<string, string[]>,
};
export type OrderWords = typeof ORDER;

export const THANKS = TOP_HITS_THANKS;
