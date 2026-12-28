// The emails of the MIDI DRUMS BIBLE evergreen launch (./evergreen.ts): the December launch emails, in the same
// order and the same words, told as one story with today's offer (the pack and its 6 bonuses, owner 2026-12-23).
// Each goes out at its time on the person's own clock: `day` counts from video 1 (day 0, 11 AM New York), `at` is
// the time of day in New York. Day 7 at 12:00 is the opening; day 14 at 00:00 (the end of day 13) the deadline.
//
// Left out of the December story on purpose: the Famous Beats bonus and its "my bad" fix (never part of the final
// offer), the Collector Box (closed on Dec 27, never pushed in emails), the early-access hour and its list, texts,
// and any guarantee or refund (owner 2026-12-24: "Don't incentivize people to refund").
//
// Rules (docs/email.md "Writing them"): one link of one word, no product plug in a PS, [countdown: bible] on its own
// line in the launch-week emails (here it is this person's own countdown). Fills, besides {first_name} and the
// counters of lib/bibleCounts.ts: {open_date} "Monday, January 11", {open_weekday}, {close_date}, {close_short}
// "January 17", {close_weekday}. Links to the pages get the person's ?eg= token when sent (lib/bibleEvergreen.ts).

export type EgEmail = {
  /** Stable: email_sends and the click counter know each email by it ("bible-eg:<id>"). Never reuse one. */
  id: string;
  day: number;
  /** New York time, "HH:MM". */
  at: string;
  subject: string;
  preheader: string;
  body: string;
};

const SITE = "https://m.thegrind.studio";
const utm = (c: string) => `utm_source=email&utm_medium=evergreen&utm_campaign=bible-eg-${c}`;
const page = (c: string, hash = "") => `${SITE}/midi-drums-bible?${utm(c)}${hash}`;
const video = (n: number, c: string) => `${SITE}/free/bible/${n}?${utm(c)}`;

export const EG_EMAILS: readonly EgEmail[] = [
  {
    id: "video-1",
    day: 0,
    at: "11:00",
    subject: "Video 1",
    preheader: "Watch it with headphones on.",
    body: `Last Tuesday I was in the car with Sicko Mode on and I counted 3 different beats in one song.

That song went to number 1 in America.

Most producers make a loop and stop there but the top producers build a song around it.

I made you a short video about it.

You will hear the drums of a verse, a hook and a switch-up one by one.

[Watch](${video(1, "video-1")}) video 1.

Brokies will skip this video but you won't.

Save the date: on {open_date} the biggest drum pack we ever made comes out.

– Grind Studio

PS. Reply and tell me how long your beats are right now. I read every answer.

PPS. Video 2 comes in 2 days.`,
  },
  {
    id: "exodus",
    day: 1,
    at: "11:00",
    subject: "210 beats nobody heard 🎁",
    preheader: "Bonus #1 is here. Here is a free sample.",
    body: `Bonus #1 is here.

Every bonus is new. Nobody has it, and it is in no other pack.

Bonus #1 is EXODUS: 210 hip-hop beats that never came out.

Trap, drill, boom bap, phonk, Jersey club and 16 more styles. 10 beats each, and every beat is a full song, part by part, in MIDI.

Here are 6 of them for free, so you hear what I mean.

[Download](${SITE}/free/download/exodus-sampler?${utm("exodus")}) the EXODUS sample.

You get all 210 free with the MIDI DRUMS BIBLE in the launch week.

– Grind Studio

PS. Reply and tell me which of the 6 you like most.`,
  },
  {
    id: "video-2",
    day: 2,
    at: "11:00",
    subject: "Video 2",
    preheader: "The whole song, part by part.",
    body: `Two days ago you saw why your beats stay loops.

Today you hear a full song, only the drums.

Intro, verse, pre-hook, hook, switch-up, breakdown, build and outro. You hear every part alone and you see every note on the screen.

Most producers make only the hook and loop it for three minutes but artists skip that beat.

The top producers make every part. That is why they get paid.

Every beat in the pack that comes out on {open_date} is built like this, all the parts, in 48 styles.

[Watch](${video(2, "video-2")}) video 2.

Brokies will watch half of it but you will watch the whole thing.

– Grind Studio

PS. Reply and tell me which part of the song you never make. I read every answer.

PPS. Bonus #2 comes tomorrow.`,
  },
  {
    id: "revelation",
    day: 3,
    at: "11:00",
    subject: "free club drums 🎁",
    preheader: "Bonus #2 is here.",
    body: `Bonus #2 is here.

It is called REVELATION.

270 beats that never came out: reggaeton, Afrobeats, amapiano, house, UK garage, techno, drum and bass and 20 more styles.

10 beats each, every beat a full song, part by part, in MIDI.

It is in no other pack and I will never sell it on its own.

Here are 6 of them for free.

[Download](${SITE}/free/download/revelation-sampler?${utm("revelation")}) the REVELATION sample.

You get all 270 free with the MIDI DRUMS BIBLE in the launch week.

– Grind Studio

PS. Video 3 comes tomorrow.`,
  },
  {
    id: "video-3",
    day: 4,
    at: "11:00",
    subject: "I didn't expect it to turn out like this",
    preheader: "Video 3 is out.",
    body: `You have a melody and you have no idea which drums go with it.

So you scroll through folders for an hour and you lose the feeling.

In video 3 I show you how to find the right drums for any song in seconds.

[Watch](${video(3, "video-3")}) video 3.

{bible_comments} producers wrote under the videos. Read them and you will see you are not the only one.

Tomorrow I show you bonus #3.

On {open_date} the pack comes out.

– Grind Studio

PS. Reply and tell me how long you scroll for drums. I read every answer.`,
  },
  {
    id: "oracle",
    day: 5,
    at: "11:00",
    subject: "*hidden bonus detected",
    preheader: "Bonus #3 is the best one but there are more.",
    body: `I kept the best one for today.

Bonus #3 is ORACLE. It is an app made for producers.

You tell it the speed and the feeling of your song.

It finds the right beat for you in the pack, and you drag it onto your track.

No more scrolling through folders for an hour.

It comes free with the MIDI DRUMS BIBLE in the launch week.

But there is more. Bonus #4 is a gift card with €25 to spend in our shop ($25 if you pay in dollars).

And there are two more: PSALMS gives you the chords, the melody and the 808 for 100 of the beats. Drunk Swing Grooves II gives you 500 drum grooves that swing.

In 2 days the pack comes out.

– Grind Studio

PS. Reply and tell me the speed you make most of your beats at.`,
  },
  {
    id: "tips",
    day: 6,
    at: "11:00",
    subject: "a few quick tips so you're ready for tomorrow",
    preheader: "Read this before 12 PM New York.",
    body: `Tomorrow the pack comes out. Here is everything you need to know.

**When?** {open_date} at 12 PM New York. The link comes by email.

**What do you get?** 48 drum styles. Every beat comes as a full song, part by part, in MIDI.

**The bonuses?** In the launch week you also get:
#1 EXODUS, 210 hip-hop beats that never came out
#2 REVELATION, 270 club, latin and afro beats that never came out
#3 ORACLE, the app that finds the right beat for your song
#4 A gift card with €25 to spend in our shop ($25 if you pay in dollars)
#5 PSALMS, the chords, the melody and the 808 for 100 of the beats
#6 Drunk Swing Grooves II, 500 drum grooves that swing

**How much?** €297, one time. In the US you can also pay monthly with Affirm or Klarna.

**Can I get the bonuses later?** No. The launch week ends on {close_date} at midnight New York, and then I take the pack off the site.

– Grind Studio

PS. Be at your computer at 11:45.`,
  },
  {
    id: "today",
    day: 7,
    at: "09:00",
    subject: "we're dropping the bible today",
    preheader: "12 PM New York.",
    body: `Today is the day.

At 12 PM New York the MIDI DRUMS BIBLE comes out.

Your link comes by email at 12. Keep this inbox open.

Ngl, I didn't sleep much.

– Grind Studio

PS. Be at your computer at 11:45.`,
  },
  {
    id: "out-now",
    day: 7,
    at: "12:00",
    subject: "MIDI DRUMS BIBLE (Out Now)",
    preheader: "Your launch week starts now.",
    body: `[Get](${page("out-now")}) the MIDI DRUMS BIBLE.

It's open for you now.

{bible_buyers} producers already have it.

48 styles. Every beat a full song. Plus 6 bonuses in the launch week.

[countdown: bible]

The launch week ends on {close_date} at midnight New York.

– Grind Studio`,
  },
  {
    id: "day-2",
    day: 8,
    at: "11:00",
    subject: "Didn't expect this reaction tbh…",
    preheader: "What happened in 24 hours.",
    body: `Yesterday the pack came out for you.

{bible_buyers} producers have it now.

Tbh I didn't expect this.

You open one beat, you drag the parts in and you have the drums of a full song.

[Get](${page("day-2")}) the MIDI DRUMS BIBLE.

The 6 bonuses are still in. They end on {close_short}.

Paying in dollars? Pick Affirm at checkout and you pay a little every month, not all today.

– Grind Studio

PS. If you got it, reply and tell me which style you opened first.`,
  },
  {
    id: "rights",
    day: 9,
    at: "11:00",
    subject: "here's the truth about my drums bro",
    preheader: "You keep 100% of what you make.",
    body: `Here is one thing you need to know.

Every beat you make with the pack is yours.

You can sell it, put it on Spotify and give it to an artist.

You keep 100% of the money. It is royalty-free.

[Get](${page("rights")}) the MIDI DRUMS BIBLE.

– Grind Studio

PS. {bible_buyers} producers have it already.`,
  },
  {
    id: "answers",
    day: 10,
    at: "11:00",
    subject: "4 quick answers about the bible",
    preheader: "Before the launch week ends.",
    body: `Before the launch week ends, here are 4 quick answers about the MIDI DRUMS BIBLE.

"Does it come with drum sounds?"
No, and that is the point. It is MIDI, so you play every beat with your own drums. The groove comes from the pack, the sound stays yours, and your beats don't sound like everyone else's.

"Does it work in my DAW?"
Yes. FL Studio, Ableton, Logic, Cubase, Studio One, Reaper, GarageBand and any DAW that opens .mid files. You open the session you already have, drag in a full song, and the intro, verse, hook and outro are already there.

"Can I sell the beats I make with it?"
Yes. It is royalty-free. Sell your beats, put them on Spotify, send them to artists. Every cent you make is yours, and nobody comes back asking for a cut.

"Can I buy it after the launch week?"
No. On {close_date} at midnight New York I take the pack off the site. Until then you get 1,920 full songs in 48 styles and 6 bonuses. PSALMS gives you the chords, the melody and the 808 for 100 of the beats, so your hook is ready before you touch a key. Drunk Swing Grooves II gives you 500 grooves that put swing in your hats and leave the snare where it hits.

[countdown: bible]

[Get](${page("answers")}) the MIDI DRUMS BIBLE.

– Grind Studio

PS. The 6 bonuses end on {close_date} at midnight New York.`,
  },
  {
    id: "hats",
    day: 12,
    at: "11:00",
    subject: "Hats",
    preheader: "Same kick and same snare.",
    body: `I took one drum beat and I made a copy of it.

The kick is the same and the snare is the same, but in the copy I put every hat exactly on time.

The copy sounds like a computer, but the first one makes your head move.

[countdown: bible]

[Listen](${page("hats", "#swing")}) to both and you will hear it in 5 seconds.

Most producers put every hat exactly on time, so their drums sound stiff and big artists never message them.

You can move every hat by hand, but it takes you all night.

In Drunk Swing Grooves II it's already done for you in 500 drum grooves, as MIDI.

This week you get it free with the MIDI DRUMS BIBLE, and it's one of 6 bonuses.

Tomorrow at midnight New York I take the pack off the site. Brokies will look for it the day after, but you know it today.

– Grind Studio`,
  },
  {
    id: "bad-news",
    day: 13,
    at: "11:00",
    subject: "I have some bad news…",
    preheader: "The launch week ends at midnight New York.",
    body: `I have some bad news.

Tonight at midnight New York the launch week ends.

After that I take the pack off the site, and the 6 bonuses are gone.

[countdown: bible]

[Get](${page("tonight")}) the MIDI DRUMS BIBLE.

PSALMS gives you the chords, the melody and the 808 for 100 of the beats. Drunk Swing Grooves II gives you 500 drum grooves.

You will make beats this year either way, but with this pack you make full songs.

– Grind Studio`,
  },
  {
    id: "7-hours",
    day: 13,
    at: "17:00",
    subject: "7 hours",
    preheader: "Then I take the pack off the site.",
    body: `Tomorrow you open your DAW to make a beat.

Most producers start with 8 bars and they stop at 8 bars, so they have nothing to send to an artist.

But you can drag in a full drum song, and the intro, the verse, the hook and the outro are already there. You pick one of 1,920 songs and you play it with your own drums.

[countdown: bible]

[Get](${page("7-hours")}) the MIDI DRUMS BIBLE before midnight New York.

You get 48 styles and 6 bonuses. In the US you can also pay monthly with Affirm or Klarna.

At midnight I take the pack off the site. Tomorrow brokies will start with 8 bars again, but you can start with a full song.

– Grind Studio`,
  },
  {
    id: "3-hours",
    day: 13,
    at: "21:00",
    subject: "Well, it's the end of the line for this",
    preheader: "3 hours left.",
    body: `In 3 hours the launch week ends and I take the pack off the site.

[countdown: bible]

[Get](${page("3-hours")}) the MIDI DRUMS BIBLE.

You get 1,920 full drum songs and 6 bonuses, but at midnight New York I close it.

Thank you to every producer who got in this week.

– Grind Studio`,
  },
  {
    // New (owner 2026-12-28: "non si deve mandare un'altra email tipo urgente?… tra 30 minuti finisce"): the short
    // last call, 30 minutes before the deadline.
    id: "30-minutes",
    day: 13,
    at: "23:30",
    subject: "30 minutes",
    preheader: "Then it's gone.",
    body: `This is a courtesy email.

In 30 minutes the launch week ends and the MIDI DRUMS BIBLE comes off the site.

[countdown: bible]

[Get](${page("30-minutes")}) it now.

After midnight New York there is no button anymore.

– Grind Studio`,
  },
];

/** The instant an email goes out for one person, from their day 0 (lib/bibleEvergreen.ts). */
export function emailTime(e: Pick<EgEmail, "day" | "at">, day0Ymd: { y: number; m: number; d: number }, nyAt: (day: { y: number; m: number; d: number }, add: number, h: number, min?: number) => number): number {
  const [h, min] = e.at.split(":").map(Number);
  return nyAt(day0Ymd, e.day, h, min);
}
