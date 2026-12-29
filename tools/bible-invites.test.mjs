// Run with tsx --test tools/bible-invites.test.mjs. No database or payment calls.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { GET as exchange } from "../app/(funnels)/midi-drums-bible/invite/route.ts";
import { GET as login } from "../app/api/checkout/account/verify/route.ts";
import { POST as logout } from "../app/api/checkout/account/session/route.ts";
import { POST as reserve } from "../app/api/checkout/bible/early/route.ts";
import { LAUNCH } from "../app/free/bible/launch.ts";
import { linkToken, SESSION_COOKIE } from "../lib/account.ts";
import { BIBLE_FUNNEL } from "../lib/bibleCounts.ts";
import { bibleAccess, bibleCheckoutError } from "../lib/bibleGate.ts";
import {
  EARLY_LIST, INVITE_COOKIE, SERIES, activeInvites, invitationFor, inviteBuyer,
  invitePath, inviteToken, qualifies, readInvite,
} from "../lib/bibleInvites.ts";
import { bibleSeries, canBuy, episodeAt } from "../lib/bibleSeries.ts";
import { issueGift, noteGift } from "../lib/gift.ts";

const headers = createRequire(import.meta.url)("next/headers");
const start = Date.parse("2027-03-01T22:32:00Z");
const email = "producer@example.com";
const kit = "midi-drum-kit";
const paid = {
  id: "pi_testorder", email, provider: "stripe", status: "succeeded", amount: 27,
  offer: null, parent: null, items: ["pack"], created: start,
};
const request = path => new Request("https://example.com" + path);
const join = body => reserve(new Request("https://example.com/api/checkout/bible/early", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
}));

// Only the queries used by invitations and cards. Model unique constraints and a server
// timestamp so a retry cannot silently replace a buyer's first invitation or gift.
function fixture(t) {
  const previous = process.env;
  t.after(() => { process.env = previous; });
  process.env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "test",
    ACCOUNT_SECRET: "test-only", NODE_ENV: "production", VERCEL_ENV: "production",
  };
  const db = {
    now: start, jar: new Map(), launch_signups: [], gift_cards: [],
    orders: [{ ...paid, funnel: kit, amount_cents: 2700, created_at: new Date(start).toISOString() }],
  };
  t.mock.method(Date, "now", () => db.now);
  t.mock.method(headers, "cookies", async () => db.jar);
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input.url ?? input);
    assert.equal(url.hostname, "db.invalid");
    const table = url.pathname.split("/").at(-1);
    assert.ok(["launch_signups", "orders", "gift_cards"].includes(table));
    const query = url.searchParams;
    if (init.method === "POST") {
      const row = JSON.parse(init.body);
      const keys = table === "launch_signups" ? ["launch", "email"] : ["source_order"];
      assert.equal(query.get("on_conflict"), keys.join(","));
      assert.match(new Headers(init.headers).get("prefer"), /ignore-duplicates/);
      if (!db[table].some(r => keys.every(k => r[k] === row[k]))) {
        const defaults = table === "launch_signups" ? { id: db[table].length + 1 } : { voided_at: null };
        db[table].push({ ...defaults, created_at: new Date(db.now).toISOString(), ...row });
      }
      return Response.json([]);
    }
    assert.equal(init.method, "GET");
    let rows = db[table];
    for (const [k, op] of query) {
      if (k === "select") continue;
      if (op.startsWith("eq.")) rows = rows.filter(r => String(r[k]) === op.slice(3));
      else if (op.startsWith("in.(")) rows = rows.filter(r => op.slice(4, -1).split(",").includes(r[k]));
      else if (op.startsWith("gte.")) rows = rows.filter(r => Date.parse(r[k]) >= Date.parse(op.slice(4)));
      else if (op === "is.null") rows = rows.filter(r => r[k] === null);
      else assert.fail("Unexpected filter " + op);
    }
    const fields = query.get("select").split(",");
    const count = rows.length;
    const page = (table === "orders" ? rows.slice(0, db.orderLimit) : rows)
      .map(r => Object.fromEntries(fields.map(k => [k, r[k]])));
    return Response.json(page, { headers: { "content-range": page.length ? `0-${page.length - 1}/${count}` : "*/" + count } });
  });
  return db;
}

test("only paid main orders after launch create an invitation, once per normalized email", async t => {
  const db = fixture(t);
  const close = Date.parse(LAUNCH.close);
  assert.ok(qualifies({ ...paid, created: close, provider: "paypal" }, "shop"));
  for (const changes of [
    { status: "processing" }, { status: "refunded" }, { provider: "gift" }, { amount: 0 },
    { created: close - 1 }, { created: undefined }, { parent: "pi_prior" }, { offer: "upsell" },
    { email: null }, { email: "  " },
  ]) await inviteBuyer({ ...paid, ...changes }, kit);
  await inviteBuyer(paid, BIBLE_FUNNEL);
  assert.equal(db.launch_signups.length, 0);
  await Promise.all([inviteBuyer(paid, kit), inviteBuyer({ ...paid, email: " PRODUCER@example.com " }, kit)]);
  const first = structuredClone(db.launch_signups[0]);
  assert.equal(first.launch, SERIES);
  assert.equal(first.email, email);
  assert.ok(!JSON.stringify(first).includes(paid.id));
  db.now += 86_400_000;
  await inviteBuyer({ ...paid, id: "pi_second", created: db.now }, "shop");
  assert.deepEqual(db.launch_signups, [first]);
  assert.deepEqual(await invitationFor(first.id), await invitationFor(" PRODUCER@example.com "));
  assert.equal((await invitationFor(email)).series.start, start);
});

test("signed invite opens only allowed paths, keeps attribution and consumes the token before tracking", async t => {
  const db = fixture(t);
  await inviteBuyer(paid, kit);
  const id = db.launch_signups[0].id;
  const token = inviteToken(id);
  assert.equal(readInvite(token), id);
  for (const invalid of [null, "", "1", "2" + token.slice(1), token + "x", token.slice(0, -1)]) {
    assert.equal(readInvite(invalid), null);
  }
  for (const target of ["/free/bible/1", "/free/bible/notify", "/free/bible/4", "/midi-drums-bible#swing", "/midi-drums-bible/order"]) {
    const path = invitePath(id, target, "email");
    assert.ok(!decodeURIComponent(path).includes(email) && !path.includes(paid.id));
    const response = await exchange(request(path + "&utm_content=step&fbclid=test&preview=open&email=private"));
    assert.equal(response.status, 303);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    const location = new URL(response.headers.get("location"), "https://example.com");
    assert.equal(location.pathname + location.hash, target);
    assert.deepEqual(Object.fromEntries(location.searchParams), {
      utm_source: "email", utm_campaign: "bible-series", utm_content: "step", fbclid: "test",
    });
    const cookie = response.cookies.get(INVITE_COOKIE);
    assert.equal(cookie.value, token);
    assert.ok(cookie.httpOnly && cookie.secure && cookie.sameSite === "lax");
    assert.equal(cookie.maxAge, (bibleSeries(start).close - start) / 1000);
  }
  const badTarget = await exchange(request(invitePath(id, "https://outside.invalid", "email")));
  assert.match(badTarget.headers.get("location"), /^\/midi-drums-bible\?/);
  const wrong = await exchange(request(invitePath(id + 1, "/free/bible/4", "email")));
  assert.equal(wrong.cookies.get(INVITE_COOKIE), undefined);
  db.now = bibleSeries(start).close;
  const expired = await exchange(request(invitePath(id, "/free/bible/4", "email")));
  assert.equal(expired.cookies.get(INVITE_COOKIE), undefined);
  assert.equal(new URL(expired.headers.get("location"), "https://example.com").searchParams.get("ended"), "1");
});

test("four episodes and a real one-hour head start across New York daylight saving time", async t => {
  const db = fixture(t);
  await inviteBuyer(paid, kit);
  const series = bibleSeries(start);
  assert.deepEqual([series.second, series.third, series.early, series.open, series.close], [
    "2027-03-08T15:00:00Z", "2027-03-15T14:00:00Z", "2027-03-21T15:00:00Z",
    "2027-03-21T16:00:00Z", "2027-03-28T04:00:00Z",
  ].map(Date.parse));
  assert.equal(episodeAt(series, series.second - 1), 1);
  assert.equal(episodeAt(series, series.second), 2);
  assert.equal(episodeAt(series, series.third), 3);
  assert.equal(episodeAt(series, series.early), 3);
  assert.equal(episodeAt(series, series.open), 4);
  assert.equal(canBuy(series, series.open - 1), false);
  assert.equal(canBuy(series, series.open), true);
  assert.equal(canBuy(series, series.close - 1), true);
  assert.equal(canBuy(series, series.close), false);

  db.jar.set("fv_bible_early", { value: "old-list-only" });
  assert.equal((await join({ reserve: true })).status, 410);
  db.jar.set(INVITE_COOKIE, { value: inviteToken(db.launch_signups[0].id) });
  assert.equal((await join({ email })).status, 410);
  db.now = series.early - 1;
  assert.ok(await bibleCheckoutError(email));
  assert.equal((await join({ reserve: true })).status, 200);
  assert.equal((await join({ reserve: true })).status, 200);
  assert.equal(db.launch_signups.filter(r => r.launch === EARLY_LIST).length, 1);
  db.now++;
  assert.equal((await join({ reserve: true })).status, 410);
  assert.equal(episodeAt((await bibleAccess()).series, db.now), 4);
  assert.equal(await bibleCheckoutError(" PRODUCER@EXAMPLE.COM "), null);
  assert.ok(await bibleCheckoutError("other@example.com"));
  db.now = series.close;
  assert.ok(await bibleCheckoutError(email));
});

test("eligibility follows the original order and stops after a recorded refund or BIBLE purchase", async t => {
  const db = fixture(t);
  await inviteBuyer(paid, kit);
  const [signup] = db.launch_signups;
  db.jar.set(INVITE_COOKIE, { value: inviteToken(signup.id) });
  db.now = bibleSeries(start).open;
  assert.equal(await bibleCheckoutError(email), null);
  db.orders.push({ ...db.orders[0], id: "pi_later" });
  db.orders[0].status = "refunded";
  assert.deepEqual(await activeInvites([signup]), []);
  assert.ok(await bibleCheckoutError(email));
  db.orders[0].status = "succeeded";
  db.orders.push({ ...db.orders[0], funnel: BIBLE_FUNNEL, id: "pi_bible", created_at: LAUNCH.open });
  assert.equal(await invitationFor(email), null);
  assert.ok(await bibleCheckoutError(email));
  db.orderLimit = 1;
  const log = t.mock.method(console, "error", () => {});
  await assert.rejects(activeInvites([signup]), /Incomplete order history/);
  assert.ok(await bibleCheckoutError(email));
  assert.equal(log.mock.callCount(), 1);
});

test("account sign-in recovers the original invitation and sign-out clears both cookies", async t => {
  const db = fixture(t);
  await inviteBuyer(paid, kit);
  db.now = bibleSeries(start).open;
  assert.ok(await bibleCheckoutError(email));
  const result = await login(request("/api/checkout/account/verify?t=" + linkToken(email, "en")));
  assert.equal(result.cookies.get(INVITE_COOKIE).maxAge, 0);
  db.jar.set(SESSION_COOKIE, result.cookies.get(SESSION_COOKIE));
  assert.equal((await bibleAccess()).series.start, start);
  assert.equal(await bibleCheckoutError(email), null);
  const signedOut = await logout();
  for (const key of [SESSION_COOKIE, INVITE_COOKIE]) assert.equal(signedOut.cookies.get(key).maxAge, 0);
});

test("one gift card per paid BIBLE order, even after expiry, with retries and voids", async t => {
  const db = fixture(t);
  db.now = bibleSeries(start).close + 60_000;
  for (const changes of [{ status: "processing" }, { offer: "upsell" }, { parent: "prior" }, { email: null }]) {
    assert.equal(await issueGift({ ...paid, ...changes }, BIBLE_FUNNEL), null);
  }
  assert.equal(await issueGift(paid, kit), null);
  assert.equal(db.gift_cards.length, 0);
  const cards = await Promise.all([issueGift(paid, BIBLE_FUNNEL), noteGift(paid, BIBLE_FUNNEL)]);
  assert.equal(db.gift_cards.length, 1);
  assert.equal(cards[0].amountCents, 2500);
  assert.equal(cards[0].sourceOrder, paid.id);
  assert.deepEqual(cards[0], cards[1]);
  db.gift_cards[0].voided_at = new Date(db.now).toISOString();
  assert.equal(await issueGift(paid, BIBLE_FUNNEL), null);
  assert.equal(db.gift_cards.length, 1);
});
