// Node 22.18+/24, no credentials or network: the MIDI DRUMS BIBLE evergreen launch's clock and emails.
// Run: node --test tools/bible-evergreen.test.mjs
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { EVERGREEN, VIDEO_DAYS, dayOf, egPhase, nyAt, nyParts, peekEg, personalLaunch, personalWords, videoOpens } from "../app/(funnels)/midi-drums-bible/evergreen.ts";
import { EG_EMAILS, emailTime } from "../app/(funnels)/midi-drums-bible/evergreen-emails.ts";

const H = 3_600_000;
const at = (e, p) => emailTime(e, dayOf(p.day0), nyAt);
const JOINS = [
  "2027-01-04T09:00:00Z", "2027-01-04T20:30:00Z", "2027-01-05T15:59:00Z", "2027-01-05T16:01:00Z",
  "2027-03-05T12:00:00Z", // the launch week crosses the US switch to summer time (March 14, 2027)
  "2027-10-30T23:00:00Z", // and back to winter time (November 7, 2027)
  "2027-06-15T04:00:00Z",
];

test("day 0 is the first 11 AM New York at least 20 hours after joining", () => {
  for (const j of JOINS) {
    const joined = Date.parse(j);
    const p = personalLaunch(joined);
    assert.ok(p.day0 >= joined + EVERGREEN.startAfterHours * H, j);
    assert.ok(p.day0 < joined + (EVERGREEN.startAfterHours + 24) * H, j);
    assert.deepEqual([nyParts(p.day0).h, nyParts(p.day0).min], [11, 0], j);
  }
});

test("the pack opens at 12 PM New York on day 7 and closes at midnight New York at the end of day 13", () => {
  for (const j of JOINS) {
    const p = personalLaunch(Date.parse(j));
    const o = nyParts(p.opens);
    const c = nyParts(p.closes);
    assert.deepEqual([o.h, o.min], [12, 0], j);
    assert.deepEqual([c.h, c.min], [0, 0], j);
    const d0 = dayOf(p.day0);
    assert.equal(Date.UTC(o.y, o.m - 1, o.d) - Date.UTC(d0.y, d0.m - 1, d0.d), 7 * 86_400_000, j);
    assert.equal(Date.UTC(c.y, c.m - 1, c.d) - Date.UTC(d0.y, d0.m - 1, d0.d), 14 * 86_400_000, j);
    assert.equal(egPhase(p, p.opens - 1), "before");
    assert.equal(egPhase(p, p.opens), "open");
    assert.equal(egPhase(p, p.closes), "closed");
  }
});

test("the emails go out in order, at their times, and the last ones 7 hours, 3 hours and 30 minutes before the deadline", () => {
  const ids = new Set(EG_EMAILS.map((e) => e.id));
  assert.equal(ids.size, EG_EMAILS.length);
  for (const j of JOINS) {
    const p = personalLaunch(Date.parse(j));
    const times = EG_EMAILS.map((e) => at(e, p));
    for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1], `${j}: ${EG_EMAILS[i].id}`);
    assert.equal(at(EG_EMAILS.find((e) => e.id === "video-1"), p), p.day0);
    assert.equal(at(EG_EMAILS.find((e) => e.id === "out-now"), p), p.opens);
    assert.equal(p.closes - at(EG_EMAILS.find((e) => e.id === "7-hours"), p), 7 * H, j);
    assert.equal(p.closes - at(EG_EMAILS.find((e) => e.id === "3-hours"), p), 3 * H, j);
    assert.equal(p.closes - at(EG_EMAILS.find((e) => e.id === "30-minutes"), p), 0.5 * H, j);
    assert.ok(times[times.length - 1] < p.closes);
    for (const e of EG_EMAILS) {
      const t = at(e, p);
      // Selling emails only once the pack is open, countdown emails only while it is.
      if (e.body.includes("[countdown:")) assert.ok(t >= p.opens && t < p.closes, e.id);
      if (/midi-drums-bible\?/.test(e.body)) assert.ok(t >= p.opens, e.id);
    }
  }
});

test("the videos open on the days of their emails", () => {
  const p = personalLaunch(Date.parse(JOINS[0]));
  for (const [n, day] of Object.entries(VIDEO_DAYS)) {
    const e = EG_EMAILS.find((x) => x.id === `video-${n}`);
    assert.equal(e.day, day);
    assert.equal(videoOpens(Number(n), p.opens), at(e, p));
  }
  assert.equal(videoOpens(4, p.opens), null);
});

test("the emails keep the rules: one link of one word, no refund or guarantee, no Collector Box, no fixed date", () => {
  const LINK = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  for (const e of EG_EMAILS) {
    const links = [...e.body.matchAll(LINK)];
    assert.ok(links.length <= 1, `${e.id}: ${links.length} links`);
    for (const l of links) assert.equal(l[1].trim().split(/\s+/).length, 1, `${e.id}: "${l[1]}"`);
    assert.equal(e.body.replace(LINK, "").match(/https?:\/\//g), null, `${e.id}: a bare address`);
    const all = `${e.subject} ${e.preheader} ${e.body}`;
    assert.doesNotMatch(all, /refund|guarantee|money back|collector box|usb|on the list|early access|december|christmas|2026|2027/i, e.id);
    assert.doesNotMatch(all, /—/, e.id);
    for (const [, k] of all.matchAll(/\{([a-z_]+)\}/g)) {
      assert.ok(["first_name", "open_date", "open_weekday", "close_date", "close_short", "close_weekday", "bible_buyers", "bible_comments"].includes(k), `${e.id}: {${k}}`);
    }
  }
});

test("the words name the right days", () => {
  const p = personalLaunch(Date.parse("2027-01-04T09:00:00Z")); // day 0 = Tuesday, January 5
  const w = personalWords(p);
  assert.equal(w.open_date, "Tuesday, January 12");
  assert.equal(w.close_date, "Monday, January 18");
  assert.equal(w.close_short, "January 18");
});

test("pages read a token's times", () => {
  const body = Buffer.from(JSON.stringify({ e: "a@example.com", o: 1_800_000_000, x: 1_800_600_000 })).toString("base64url");
  assert.deepEqual(peekEg(`${body}.sig`), { opens: 1_800_000_000_000, closes: 1_800_600_000_000 });
  assert.equal(peekEg("nonsense"), null);
  assert.equal(peekEg(undefined), null);
});
