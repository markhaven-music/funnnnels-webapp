import type { BibleSeries } from "@/lib/bibleSeries";
import { bibleClockId } from "@/lib/emailClock";
import { dayIn, instantAt } from "@/lib/tz";

const NY = "America/New_York";
const HOUR = 3_600_000;
const SALES = "/midi-drums-bible";
const PRICE = "It’s $297 in the US or €297 in the eurozone. One payment.";

export type BibleEmail = { id: string; subject: string; body: string; path: string };

/**
 * One hour to send each step. A missed send never rolls into the next day's mail.
 * The outbox checks eligibility, claims the step once and fills {invite} before letter().
 */
export function dueBibleEmail(series: BibleSeries, now: number): BibleEmail | null {
  if (now < series.start || now >= series.close) return null;
  const due = (at: number) => now >= at && now < at + HOUR;
  const step = (id: string, subject: string, path: string, body: string): BibleEmail => {
    const clock = now >= series.early ? `\n\n[countdown: ${bibleClockId(series.close)}]` : "";
    return { id, subject, path, body: `${body}${clock}\n\n– Grind Studio` };
  };

  if (due(series.start + 2 * HOUR)) {
    return step("loop", "What happens after bar 8?", "/free/bible/1", `You’re just in time for the MIDI DRUMS BIBLE launch. The first video is up.

Open a beat you never finished. Hit play and let those eight bars loop.

Where would you bring the verse in? What would you change on the drums?

I made a short video about the part where I used to get stuck.

[Watch]({invite}) the first video.`);
  }
  if (due(series.second)) {
    return step("song", "Keep the melody. Change the drums.", "/free/bible/2", `Try this on your last loop.

Mute the kick for the intro. Bring it back for the verse. Save your busiest hats for the hook.

[Watch]({invite}) how the drums carry a whole song.`);
  }
  if (due(series.third)) {
    return step("finder", "How long do you scroll for drums?", "/free/bible/3", `Say your loop runs at 154 BPM. Would you check the drums at 77?

I built ORACLE to find beats by tempo and feel. It checks half and double time too.

[Watch]({invite}) how I pick a beat.`);
  }
  if (series.listed && due(series.early)) {
    return step("early", "Your early access is open", "/free/bible/4", `You’re on the list, so you get the first hour.

[Watch]({invite}) the last video and open the MIDI DRUMS BIBLE.

You get 1,920 full drum tracks in 48 styles and all six bonuses.

${PRICE}`);
  }
  if (!series.listed && due(series.open)) {
    return step("open", "Your MIDI DRUMS BIBLE invite", "/free/bible/4", `Your invitation is open.

Each beat comes as a full song in MIDI. Drag the whole thing into your DAW or take just the hook.

[Watch]({invite}) the last video and see all six MIDI DRUMS BIBLE bonuses.

${PRICE}`);
  }

  // Local calendar days, including the weeks New York changes its clocks.
  const day = dayIn(now, NY);
  const fromOpening = (Date.parse(day) - Date.parse(dayIn(series.open, NY))) / 86_400_000;
  const at = (offset: number, hour: number) => fromOpening === offset && due(instantAt(day, hour, NY));
  if (at(-8, 10)) {
    return step("exodus", "Six beats from EXODUS", "/free/download/exodus-sampler", `I pulled six beats from EXODUS for you.

Trap, drill, boom bap, phonk, Jersey club and West Coast.

[Download]({invite}) the free sampler. Play the MP3s first, then drop your favorite MIDI into your DAW.`);
  }
  if (at(-4, 10)) {
    return step("revelation", "Try these on the same loop", "/free/download/revelation-sampler", `Put an Afrobeats groove under your loop. Now try Amapiano with the same chords.

[Download]({invite}) six free beats from REVELATION.

You also get reggaeton, house, UK garage and drum and bass. Each beat comes with an MP3 preview.`);
  }
  if (!series.listed && at(-1, 10)) {
    return step("list", "Want to get in an hour early?", "/free/bible/notify", `Your MIDI DRUMS BIBLE invite opens tomorrow at noon, New York time.

[Join]({invite}) the early access list and you can get in at 11 AM instead.`);
  }
  if (at(1, 11)) {
    return step("oracle", "Try your BPM", SALES + "#oracle", `Got a loop waiting on drums?

[Try]({invite}) ORACLE. Put in your BPM, pick a feel and listen to the matches.

Keep the tempo and change the feel. Which beat fits your loop?

ORACLE comes with the MIDI DRUMS BIBLE.`);
  }
  if (at(2, 11)) {
    return step("faq", "Can I grab just the hook?", SALES + "#faq", `You can.

Open ORACLE in your browser. Pick a beat and download the hook. Drop the MIDI on a drum track and load your own sounds.

You can leave the Vault and the MP3 previews for later.

Here are the [answers]({invite}) to a few more questions about the MIDI DRUMS BIBLE.`);
  }
  if (at(3, 11)) {
    return step("psalms", "The chords for Trap 01", SALES + "#psalms", `I put a piano under Trap 01 from the MIDI DRUMS BIBLE.

[Listen]({invite}) to the verse, hook and bridge at 154 BPM.

PSALMS gives you the chords, a melody and 808 parts for 100 specific BIBLE beats. Drop the MIDI on your own instruments and change any note.`);
  }
  if (at(5, 11)) {
    return step("swing", "I only moved the hats", SALES + "#swing", `I took Neo Soul 05 and made a copy. On the copy I snapped just the hats to straight sixteenths.

[Compare]({invite}) Straight hats and Groove MIDI while the beat plays. Listen to the space between the hats and the snare.

Drunk Swing Grooves II comes with the MIDI DRUMS BIBLE. You get 500 grooves and 100 timing templates.

Your invite closes tomorrow at midnight, New York time.`);
  }
  if (at(6, 11)) {
    return step("today", "Your invite closes tonight", SALES + "#get", `You’ve got until midnight tonight, New York time, to get the MIDI DRUMS BIBLE.

One payment gets you 1,920 full drum tracks in 48 styles and six bonuses.

PSALMS, Drunk Swing Grooves II, ORACLE, EXODUS, REVELATION and a GRIND STUDIO shop gift card.

Here’s the full [offer]({invite}).`);
  }
  if (at(6, 21)) {
    return step("tonight", "Midnight in New York", SALES + "#get", `Your invitation closes at midnight tonight, New York time.

[Get]({invite}) the MIDI DRUMS BIBLE with all six bonuses.

Your files and ORACLE stay in your account after the offer closes.

Thanks for listening this week.`);
  }
  // The last call (owner 2026-12-28: "non si deve mandare un'altra email tipo urgente?… tra 30 minuti finisce"):
  // 30 minutes before the close. Its window ends at the close (nothing goes out after it, see the first line).
  if (at(6, 23.5)) {
    return step("last-call", "30 minutes", SALES + "#get", `This is a courtesy email.

In 30 minutes your invitation closes and the MIDI DRUMS BIBLE comes off the site for you.

[Get]({invite}) it now.

After midnight New York there is no button anymore.`);
  }
  return null;
}
