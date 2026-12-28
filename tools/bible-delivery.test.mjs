// tsx --test tools/bible-delivery.test.mjs. Real Supabase query builder, in-memory responses only.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { bibleDeliveries } from "../lib/bibleDelivery.ts";
import { EARLY_LIST, SERIES, readInvite } from "../lib/bibleInvites.ts";
import { LAUNCH } from "../app/free/bible/launch.ts";

const start = Date.parse("2027-03-14T04:30:00Z"); // March 13, 11:30 PM in New York, before the clock change
const hour = 3_600_000;
const iso = ms => new Date(ms).toISOString();
const deliveries = now => Array.fromAsync(bibleDeliveries(now));
const ref = step => SERIES + "-" + step;

function fixture(t) {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "test-only" };
  const db = { launch_signups: [], orders: [], contacts: [], email_sends: [] };
  const pages = [];
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input.url ?? input);
    assert.equal(url.origin, "https://db.invalid");
    assert.equal(init.method, "GET");
    const table = url.pathname.split("/").pop();
    const q = url.searchParams;
    let rows = db[table].slice();
    // Honor the same filters as PostgREST, including the disjoint New York day ranges.
    for (const [field, value] of q) {
      if (value.startsWith("eq.")) rows = rows.filter(r => r[field] === value.slice(3));
      if (value.startsWith("gte.")) rows = rows.filter(r => Date.parse(r[field]) >= Date.parse(value.slice(4)));
      if (value.startsWith("in.(")) {
        const ids = value.slice(4, -1).split(",");
        rows = rows.filter(r => ids.includes(r[field]));
      }
    }
    if (table === "launch_signups" && q.get("launch") === "eq." + SERIES) {
      const windows = [...q.get("or").matchAll(/and\(created_at\.gte\.([^,]+),created_at\.lt\.([^)]+)\)/g)];
      assert.ok(windows.length);
      rows = rows.filter(r => windows.some(([, a, b]) => r.created_at >= a && r.created_at < b));
      assert.equal(q.get("order"), "id.asc");
      rows.sort((a, b) => a.id - b.id);
      const offset = Number(q.get("offset"));
      pages.push(offset);
      rows = rows.slice(offset, offset + Number(q.get("limit")));
    }
    if (table === "orders") assert.equal(q.get("status"), "eq.succeeded");
    if (table === "contacts") assert.equal(q.get("status"), "eq.subscribed");
    if (table === "email_sends") {
      assert.equal(q.get("kind"), "eq.launch");
      assert.ok(q.get("ref").startsWith("in.(" + SERIES + "-"));
    }
    const fields = q.get("select").split(",");
    const data = rows.map(r => Object.fromEntries(fields.map(key => [key, r[key]])));
    const range = data.length ? `0-${data.length - 1}/${data.length}` : "*/0";
    return Response.json(data, { headers: { "content-range": range } });
  });

  function add(id, at = start) {
    const email = `buyer${id}@example.com`;
    const order = { id: "pi_private" + id, email, status: "succeeded", provider: "stripe", amount_cents: 2700,
      funnel: "midi-drum-kit", offer: null, parent: null, created_at: iso(at) };
    const contact = { email, status: "subscribed", tags: [], name: "Sam", lang: "en" };
    const utm = { purchase: createHash("sha256").update(order.id).digest("hex") };
    db.launch_signups.push({ id, email, launch: SERIES, created_at: iso(at), utm });
    db.contacts.push(contact);
    db.orders.push(order);
    return { email, order, contact };
  }
  return { db, add, pages };
}

function checkLink(message, step, path, id) {
  assert.equal(message.ref, ref(step));
  assert.doesNotMatch(message.body, /\{invite\}|@|%40|pi_private/i);
  const links = [...message.body.matchAll(/\[\w+\]\((https:\/\/[^)]+)\)/g)];
  assert.equal(links.length, 1);
  const url = new URL(links[0][1]);
  assert.equal(url.origin, "https://m.thegrind.studio");
  const tags = { utm_source: "email", utm_medium: "launch", utm_campaign: "bible-series", utm_content: step };
  if (id !== undefined) {
    assert.equal(url.pathname, "/midi-drums-bible/invite");
    const token = url.searchParams.get("i");
    assert.equal(readInvite(token), id);
    assert.deepEqual(Object.fromEntries(url.searchParams), { ...tags, i: token, to: path });
  } else {
    assert.equal(url.pathname, path);
    assert.deepEqual(Object.fromEntries(url.searchParams), tags);
  }
}

test("the first lesson has a signed invitation, and public samplers never carry it", async t => {
  const { add } = fixture(t);
  add(83);
  assert.deepEqual(await deliveries(start + 2 * hour - 1), []);
  checkLink((await deliveries(start + 2 * hour))[0], "loop", "/free/bible/1", 83);
  assert.deepEqual(await deliveries(start + 3 * hour), []);
  for (const [day, step] of [[25, "exodus"], [29, "revelation"]]) {
    const mails = await deliveries(Date.parse(`2027-03-${day}T14:10:00Z`));
    assert.equal(mails.length, 1);
    checkLink(mails[0], step, `/free/download/${step}-sampler`);
  }
});

test("early access and noon use distinct recipients across DST, with the right final-day link", async t => {
  const { db, add } = fixture(t);
  const early = Date.parse("2027-04-02T15:00:00Z");
  const listed = add(1);
  const regular = add(2);
  const late = add(3);
  db.launch_signups.push(
    { launch: EARLY_LIST, email: listed.email, created_at: iso(early - 1) },
    { launch: LAUNCH.key, email: regular.email, created_at: LAUNCH.early },
    { launch: EARLY_LIST, email: late.email, created_at: iso(early) },
  );
  const first = await deliveries(early);
  assert.deepEqual(first.map(m => m.to.email), [listed.email]);
  checkLink(first[0], "early", "/free/bible/4", 1);
  const noon = await deliveries(early + hour);
  assert.deepEqual(noon.map(m => m.to.email), [regular.email, late.email]);
  checkLink(noon[0], "open", "/free/bible/4", 2);
  assert.deepEqual(await deliveries(early + 2 * hour), []);
  const last = await deliveries(Date.parse("2027-04-09T01:15:00Z"));
  assert.equal(last.length, 3);
  checkLink(last[0], "tonight", "/midi-drums-bible#get", 1);
  assert.match(last[0].body, /\[countdown: bible-2027-04-08\]/);
  assert.deepEqual(await deliveries(Date.parse("2027-04-09T04:00:00Z")), []);
});

test("re-check payment, prior ownership, subscription and each email's own send record", async t => {
  const { db, add } = fixture(t);
  add(1).contact.status = "unsubscribed";
  add(2).contact.tags.push("buyer-midi-drums-bible");
  add(3).contact.tags.push("owns-midi-drums-bible");
  add(4).order.status = "chargeback";
  add(5).order.status = "refunded";
  db.orders.push({ ...add(6).order, id: "pi_oldbible", created_at: LAUNCH.open, funnel: "midi-drums-bible" });
  db.email_sends.push({ email: add(7).email, kind: "launch", ref: ref("loop") });
  const eligible = add(8);
  eligible.order.provider = "paypal";
  db.email_sends.push({ email: eligible.email, kind: "launch", ref: ref("song") },
    { email: eligible.email, kind: "sequence", ref: ref("loop") });
  add(9).order.id = "pi_other_order";
  add(10);
  db.contacts.pop();
  const due = await deliveries(start + 2 * hour);
  assert.deepEqual(due.map(m => m.to.email), [eligible.email]);
  checkLink(due[0], "loop", "/free/bible/1", 8);
  db.email_sends.push({ email: eligible.email, kind: "launch", ref: due[0].ref });
  assert.deepEqual(await deliveries(start + 2 * hour + 60_000), []);
});

test("an entirely skipped batch does not starve the next eligible buyer", async t => {
  const { db, add, pages } = fixture(t);
  for (let id = 1; id <= 30; id++) db.email_sends.push({ email: add(id).email, kind: "launch", ref: ref("loop") });
  const { email } = add(31);
  assert.deepEqual((await deliveries(start + 2 * hour)).map(m => m.to.email), [email]);
  assert.deepEqual(pages, [0, 30]);
});

test("every cohort shares the correct New York send hour, without spilling into another step", async t => {
  const { db, add } = fixture(t);
  const localDay = "2027-03-20";
  const send = utcHour => Date.parse(`${localDay}T${utcHour}:05:00Z`);
  for (let age = 1; age <= 27; age++) add(age, send(16) - age * 24 * hour);
  const due = async utcHour => (await deliveries(send(utcHour))).map(m => m.ref);
  assert.deepEqual(await due(14), ["song", "exodus", "finder", "revelation", "list"].map(ref));
  assert.deepEqual(await due(15), ["oracle", "faq", "psalms", "swing", "today"].map(ref));
  assert.deepEqual(await due(16), [ref("open")]);
  assert.deepEqual(await due(17), []);
  db.email_sends.push({ email: "buyer23@example.com", kind: "launch", ref: ref("psalms") });
  assert.deepEqual(await due(15), ["oracle", "faq", "swing", "today"].map(ref));
});
