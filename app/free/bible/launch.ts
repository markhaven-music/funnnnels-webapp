// MIDI DRUMS BIBLE launch: one place for the moment the cart opens and the early-access promise.
// The list gets in 1 hour before everyone (Cymatics' "1 hour head start"): that hour must really exist
// on launch day (the early link opens at EARLY, the public page at OPEN).
export const LAUNCH = {
  key: "midi-drums-bible-2026",
  open: "2026-12-21T17:00:00Z", // 12 PM New York, 18:00 Italy
  early: "2026-12-21T16:00:00Z", // 11 AM New York, 17:00 Italy: the list gets in
  close: "2026-12-28T05:00:00Z", // midnight New York, Dec 27: the launch week (and the Collector Box) ends
  // The key in the list's own 16:00 email link (?k=…): whoever opens that link is let in without typing their
  // email again (2026-12-13: one step less for the warmest buyers). It only opens the 1-hour head start.
  earlyKey: "3b4ee08ada0516c92e5dc79d",
};

/**
 * The launch clock. Always the real time in production. On a Preview deploy or a local run, BIBLE_TEST_NOW (an ISO
 * time, e.g. 2026-12-21T16:30:00Z) stands in for "now", so the launch hours can be tested before they come
 * (2026-12-13, owner: "voglio che il lancio converta bene senza intoppi").
 */
export function testNow(): number | null {
  const t = process.env.VERCEL_ENV === "production" ? "" : process.env.BIBLE_TEST_NOW;
  const n = t ? Date.parse(t) : NaN;
  return Number.isNaN(n) ? null : n;
}
export const launchNow = (): number => testNow() ?? Date.now();

export const CONSENT_TEXT =
  "I wanna get notified. Grind Studio can text me about the MIDI DRUMS BIBLE launch, 3 messages at most. Not needed to buy anything. Message and data rates may apply. Reply HELP for help, STOP to stop.";
