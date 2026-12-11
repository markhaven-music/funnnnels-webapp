// MIDI DRUMS BIBLE launch: the four free videos (Product Launch Formula, launch 2026-12-21).
// Made with ~/Desktop/MIDI Drum Kit 2 Tools/launch/bible_video.py, voice Young Jamal (ElevenLabs).
// Copy follows the Grind Studio email tone (~/.claude/CLAUDE.md): simple words, "you", no metaphors.
export type Video = { n: number; wistiaId: string | null; /** Uploaded already, shown from `opens` on (the page revalidates every 5 min). */ media?: string; opens?: string; title: string; out: string; lines: string[]; homework?: string[]; ask?: string; quick?: string[] };

export const VIDEOS: Video[] = [
  {
    n: 1,
    wistiaId: "nl6o2a0jlc",
    title: "Why your beats stay loops",
    out: "December 1",
    lines: [
      "A loop is 8 bars but a song is 3 minutes.",
      "Watch the video and listen to the drums. You will hear what top producers do after the loop.",
    ],
    ask: "Do you struggle to turn your loops into full songs?",
    quick: ["Yes, my beats stay loops", "Yes, I never finish a song", "Sometimes", "No, I finish my songs"],
  },
  { n: 2, wistiaId: null, media: "uxgsuj1rdu", opens: "2026-12-08T15:00:00Z", title: "The whole song, in the drums", out: "December 8", lines: [], ask: "Do you struggle to make the parts after the hook?",
    quick: ["Yes, I only make the hook", "Yes, the intro and outro", "Yes, the switch-up", "No, I make every part"] },
  { n: 3, wistiaId: null, media: "w8rurtyuml", opens: "2026-12-15T15:00:00Z", title: "The right drums in seconds", out: "December 15", lines: [],
    ask: "How long do you scroll for drums before you start a beat?",
    quick: ["Over an hour", "About 30 minutes", "A few minutes", "I use the same drums every time"] },
  { n: 4, wistiaId: null, media: "olwag9yq77", opens: "2026-12-21T17:00:00Z", title: "The pack comes out", out: "December 21", lines: [],
    ask: "Which style do you open first?", quick: ["Trap", "Boom bap", "Afrobeats", "House"] },
];

/** The videos as a visitor sees them right now: an uploaded video counts as out (wistiaId set) only from its `opens` time. */
export function videos(now = Date.now()): Video[] {
  return VIDEOS.map((v) => (v.media && !v.wistiaId && v.opens && now >= new Date(v.opens).getTime() ? { ...v, wistiaId: v.media } : v));
}
