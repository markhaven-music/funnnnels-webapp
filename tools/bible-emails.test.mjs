// Run with tsx --test tools/bible-emails.test.mjs. No database or network.
import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { GET } from "../app/api/checkout/countdown/route.ts";
import { dueBibleEmail } from "../lib/bibleEmails.ts";
import { bibleSeries } from "../lib/bibleSeries.ts";
import { bibleClockId, clockGif, emailClock } from "../lib/emailClock.ts";
import { ctaProblem, letter, readClickToken, render } from "../lib/mail.ts";
import { addDays, instantAt } from "../lib/tz.ts";

const hour = 3_600_000;
const at = (date, offset, h) => instantAt(addDays(date, offset), h, "America/New_York");
const steps = [
  ["song", 7, 10, "/free/bible/2"],
  ["exodus", 12, 10, "/free/download/exodus-sampler"],
  ["finder", 14, 10, "/free/bible/3"],
  ["revelation", 16, 10, "/free/download/revelation-sampler"],
  ["list", 19, 10, "/free/bible/notify"],
  ["open", 20, 12, "/free/bible/4"],
  ["oracle", 21, 11, "/midi-drums-bible#oracle"],
  ["faq", 22, 11, "/midi-drums-bible#faq"],
  ["psalms", 23, 11, "/midi-drums-bible#psalms"],
  ["swing", 25, 11, "/midi-drums-bible#swing"],
  ["today", 26, 11, "/midi-drums-bible#get"],
  ["tonight", 26, 21, "/midi-drums-bible#get"],
];
// The last call sits 30 minutes before the close, so its window is cut short by the close.
const lastCall = ["last-call", 26, 23.5, "/midi-drums-bible#get"];

test("New York calendar including both clock changes, one hour per step and no catch-up", () => {
  for (const date of ["2027-02-16", "2027-10-12", "2027-12-20"]) {
    const start = at(date, 0, 23) + 35 * 60_000;
    const series = bibleSeries(start);
    assert.equal(dueBibleEmail(series, start - 1), null);
    assert.equal(dueBibleEmail(series, start + 2 * hour - 1), null);
    assert.equal(dueBibleEmail(series, start + 2 * hour).id, "loop");
    assert.equal(dueBibleEmail(series, start + 3 * hour), null);
    for (const [id, offset, h, path] of steps) {
      const now = at(date, offset, h);
      assert.equal(dueBibleEmail(series, now - 1), null);
      const message = dueBibleEmail(series, now);
      assert.equal(message.id, id);
      assert.equal(message.path, path);
      assert.deepEqual(dueBibleEmail(series, now + hour - 1), message);
      assert.equal(dueBibleEmail(series, now + hour), null);
    }
    {
      const [id, offset, h, path] = lastCall;
      const now = at(date, offset, h);
      assert.equal(series.close - now, 30 * 60_000);
      assert.equal(dueBibleEmail(series, now - 1)?.id ?? null, null);
      assert.equal(dueBibleEmail(series, now).id, id);
      assert.equal(dueBibleEmail(series, now).path, path);
      assert.equal(dueBibleEmail(series, series.close - 1).id, id);
    }
    assert.equal(dueBibleEmail(series, series.close), null);
    assert.equal(dueBibleEmail(series, series.close + 20 * hour), null);
  }
});

test("one opening per buyer and no list reminder for someone already on it", () => {
  const listed = bibleSeries(at("2027-03-01", 0, 1), true);
  const regular = { ...listed, listed: false };
  assert.equal(dueBibleEmail(listed, at("2027-03-01", 19, 10)), null);
  assert.equal(dueBibleEmail(regular, listed.early), null);
  assert.equal(dueBibleEmail(listed, listed.early).path, "/free/bible/4");
  assert.equal(dueBibleEmail(listed, listed.open - 1).id, "early");
  assert.equal(dueBibleEmail(listed, listed.open), null);
  assert.equal(dueBibleEmail(regular, listed.open).id, "open");
});

test("every letter keeps one one-word tracked link, unsubscribe and the correct countdown", t => {
  const before = process.env.ACCOUNT_SECRET;
  process.env.ACCOUNT_SECRET = "test-only";
  t.after(() => {
    if (before === undefined) delete process.env.ACCOUNT_SECRET;
    else process.env.ACCOUNT_SECRET = before;
  });
  const date = "2027-02-16";
  const series = bibleSeries(at(date, 0, 12));
  const all = [dueBibleEmail(series, series.start + 2 * hour), dueBibleEmail({ ...series, listed: true }, series.early),
    ...[...steps, lastCall].map(([, day, h]) => dueBibleEmail(series, at(date, day, h)))];
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
  for (const { id, path, body, subject } of all) {
    const invite = "https://m.thegrind.studio/midi-drums-bible/invite?i=test&to=" + encodeURIComponent(path);
    assert.equal(body.match(/\[\w+\]\(\{invite\}\)/g)?.length, 1, id);
    assert.equal(ctaProblem(body.replace("{invite}", invite)), null);
    assert.doesNotMatch(body + subject, /refund|guarantee|December|off sale|2026|Black Friday|TOP HITS/i);
    const msg = letter({ to: { email: "producer@example.com" }, subject, body, vars: { invite }, track: { kind: "launch", ref: id } });
    assert.equal(msg.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
    const links = [...msg.html.matchAll(/\/api\/checkout\/go\?t=([\w.-]+)/g)];
    assert.equal(links.length, 1);
    assert.equal(readClickToken(links[0][1]).url, invite);
    assert.ok(msg.text.includes(invite));
    assert.doesNotMatch(msg.html + msg.text, /\{invite\}|\[countdown:/);
    if (path === "/free/bible/4" || path.startsWith("/midi-drums-bible")) {
      assert.match(msg.html, /countdown\?c=bible-2027-03-14"/);
      assert.match(msg.html, /March 14, 2027, New York time/);
      assert.match(msg.text, /March 14, 2027, New York time/);
    } else assert.doesNotMatch(msg.html, /checkout\/countdown/);
  }
});

test("the clock uses the exact cohort midnight without a recipient or the old artwork date", async t => {
  const fetchClock = id => GET(new Request(`https://example.com/api/checkout/countdown?c=${id}`));
  let now;
  t.mock.method(Date, "now", () => now);
  for (const end of ["2027-03-15T04:00:00Z", "2027-11-08T05:00:00Z"]) {
    const close = Date.parse(end);
    const id = bibleClockId(close);
    assert.equal(Date.parse(emailClock(id).close), close);
    for (now of [close - hour, close - 3_100, close - 1, close, close + hour]) {
      const response = await fetchClock(id);
      assert.match(response.headers.get("cache-control"), /no-store/);
      assert.equal(response.headers.get("content-type"), "image/gif");
      const gif = Buffer.from(await response.arrayBuffer());
      const { pages, width, height } = await sharp(gif, { animated: true }).metadata();
      assert.equal(width, 960);
      assert.equal(pages, Math.max(1, Math.min(90, 1 + Math.floor((close - now) / 1000))));
      assert.equal(height, 260 * pages);
      assert.deepEqual(gif, clockGif(Math.max(0, close - now), true));
    }
  }
  for (const id of ["", "bible-2027-02-29", "bible-2027-13-01", "constructor", "__proto__"]) {
    assert.equal((await fetchClock(id)).status, 404);
  }
  const legacy = Buffer.from(await (await fetchClock("bible")).arrayBuffer());
  assert.equal(legacy.readUInt16LE(8), 316);
  assert.equal(render("[countdown: bible]").text, "Sales close December 27 at midnight, New York time.");
});
