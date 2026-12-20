// Run from the project root using npx tsx --test tools/bible-sms.test.mjs.
// Fake account, in-memory database and transport. No credentials or network needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHmac } from "node:crypto";
import { LAUNCH } from "../app/free/bible/launch.ts";
import { SMS_LIST, SMS_CONSENT } from "../app/free/bible/smsConsent.ts";
import { alerts, candidates, inboundUrl, runLaunchSms, validInbound, wantsStop } from "../lib/launchSms.ts";
import { biblePhone } from "../lib/biblePhone.ts";
import { POST as inbound } from "../app/api/sms/inbound/route.ts";

const p = "+12025550134", q = "+12025550137", email = "test@example.com";
const us = new Set(["US"]);
const list = [{ email, phone: p }, { email: "alias@example.com", phone: p }, { email: "other@example.com", phone: q }];

test("separate consent, two short messages and only allowed destinations", () => {
  assert.notEqual(SMS_LIST, LAUNCH.key);
  assert.equal(alerts.length, 2);
  for (const alert of alerts) {
    assert.match(alert.body, /^[A-Za-z0-9 ?=.:/_-]{1,160}$/);
    assert.match(alert.body, /Reply STOP/);
    assert(!alert.body.includes("k="));
  }
  assert.equal(biblePhone("202 555 0134", "US").number, p);
  assert.equal(biblePhone("333 1234567", "IT").country, "IT");
  assert.equal(biblePhone("123", "US"), null);
  assert.deepEqual(candidates(list, new Set([email]), us), [q]);
  assert.deepEqual(candidates(list, new Set(), us), [p, q]);
  assert.deepEqual(candidates(list, new Set(), new Set()), []);
  assert(wantsStop({ Body: " Stop " }));
  assert(!wantsStop({ Body: "HELP" }));
  assert(wantsStop({ OptOutType: "STOP" }));
});

test("signed STOP, dry runs, concurrency, retries and expiration", async (t) => {
  const sid = "AC" + "0".repeat(32), mg = "MG" + "0".repeat(32);
  const old = process.env;
  t.after(() => { process.env = old; });
  process.env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "fake",
    TWILIO_ACCOUNT_SID: sid, TWILIO_MESSAGING_SERVICE_SID: mg, TWILIO_AUTH_TOKEN: "fake",
    SMS_LEDGER_SECRET: "fake", SMS_LAUNCH: "on", SMS_COUNTRIES: "US", SMS_MAX_RECIPIENTS: "50", VERCEL_ENV: "preview",
  };
  const fields = { AccountSid: sid, MessagingServiceSid: mg, Body: "Stop", From: p };
  const sig = createHmac("sha1", "fake").update(inboundUrl + "AccountSid" + sid + "BodyStopFrom" + p + "MessagingServiceSid" + mg).digest("base64");
  assert(validInbound(fields, sig));
  assert(!validInbound({ ...fields, From: q }, sig));
  assert(!validInbound(fields, null));
  let now = Date.parse(LAUNCH.early) - 1;
  t.mock.method(Date, "now", () => now);
  const keys = new Set(), sent = [];
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input.url ?? input);
    if (url.hostname === "api.twilio.com") {
      sent.push(init.body.get("To"));
      return Response.json({ sid: "stub", status: "accepted" }, { status: 201 });
    }
    assert.equal(url.hostname, "db.invalid");
    if (url.pathname.includes("rest/v1/")) {
      const signups = url.pathname.endsWith("/launch_signups");
      if (signups) {
        assert.equal(url.searchParams.get("launch"), "eq." + SMS_LIST);
        assert.equal(url.searchParams.get("sms_consent"), "eq.true");
        assert.equal(url.searchParams.get("consent_text"), "eq." + SMS_CONSENT);
      }
      return Response.json(signups ? list : [], { headers: { "content-range": signups ? "0-2/3" : "*/0" } });
    }
    if (url.pathname.includes("/list/")) {
      const { prefix, search } = JSON.parse(init.body);
      return Response.json(keys.has(prefix + "/" + search) ? [{ name: search }] : []);
    }
    const key = url.pathname.split("/bible-launch-sms/")[1];
    assert.match(key, /^(stops|open|last-day)\/[a-f0-9]{64}\.json$/);
    if (keys.has(key) && new Headers(init.headers).get("x-upsert") !== "true") {
      return Response.json({ statusCode: "409", error: "Duplicate", message: "Already exists" }, { status: 409 });
    }
    keys.add(key);
    return Response.json({ Key: key });
  });
  const reply = (signature) => inbound(new Request(inboundUrl, { method: "POST", body: new URLSearchParams(fields), headers: { "x-twilio-signature": signature } }));
  assert.equal((await reply("bad")).status, 403);
  assert.equal(keys.size, 0);
  assert.equal((await reply(sig)).status, 200);
  assert.equal(keys.size, 1);
  assert.equal(await runLaunchSms(), null);
  now++;
  assert.equal((await runLaunchSms()).eligible, 1);
  process.env.VERCEL_ENV = "production";
  assert.equal((await runLaunchSms(true)).eligible, 1);
  assert.deepEqual(sent, []);
  await Promise.all([runLaunchSms(), runLaunchSms()]);
  await runLaunchSms();
  assert.deepEqual(sent, [q]);
  now = Date.parse(LAUNCH.open);
  assert.equal(await runLaunchSms(), null);
  now = alerts[1].start;
  await runLaunchSms();
  assert.deepEqual(sent, [q, q]);
  now = Date.parse(LAUNCH.close);
  assert.equal(await runLaunchSms(), null);
});

test("returning visitors can opt in separately without duplicating the signup or replacing a number", async (t) => {
  const { POST: join } = await import("../app/api/checkout/bible/route.ts");
  const old = process.env;
  t.after(() => { process.env = old; });
  process.env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "fake",
    BIBLE_TEST_NOW: "2026-12-20T14:00:00Z", VERCEL_ENV: "preview",
  };
  const rows = new Map();
  const contact = { email, tags: ["bible-waitlist"], status: "unsubscribed" };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input.url ?? input);
    assert.equal(url.hostname, "db.invalid");
    if (url.pathname.endsWith("/contacts")) {
      if (init.method === "PATCH") assert(!("status" in JSON.parse(init.body)));
      return Response.json(init.method === "GET" ? [contact] : contact);
    }
    assert(url.pathname.endsWith("/launch_signups"));
    if (init.method === "GET") return Response.json([...rows.values()]);
    const body = JSON.parse(init.body);
    assert.match(new Headers(init.headers).get("prefer"), /ignore-duplicates/);
    if (rows.has(body.launch)) return Response.json([]);
    rows.set(body.launch, body);
    return Response.json([{ id: "stub" }]);
  });
  const submit = (body) => join(new Request("https://db.invalid", { method: "POST", body: JSON.stringify({ email, ...body }) }));
  assert.equal((await submit({ sms: true, phone: p })).status, 400);
  assert.equal((await submit({ sms: true, consent: SMS_CONSENT, phone: "123" })).status, 400);
  assert.equal(rows.size, 0);
  assert.equal((await (await submit({ phone: p, sms: false })).json()).joined, true);
  assert.equal(rows.size, 1);
  assert.equal(rows.get(LAUNCH.key).phone, undefined);
  const oldRow = { ...rows.get(LAUNCH.key), phone: p, consent_text: "old required consent", sms_consent: true };
  rows.set(LAUNCH.key, oldRow);
  const opt = { sms: true, phone: p, consent: SMS_CONSENT };
  const repeat = await (await submit(opt)).json();
  assert.equal(repeat.joined, false);
  assert.equal(repeat.warning, "");
  assert.equal(rows.get(SMS_LIST).phone, p);
  assert.equal(rows.get(SMS_LIST).consent_text, SMS_CONSENT);
  assert((await (await submit({ ...opt, phone: q })).json()).warning);
  await submit({});
  assert.equal(rows.size, 2);
  assert.equal(rows.get(SMS_LIST).phone, p);
  assert.deepEqual(rows.get(LAUNCH.key), oldRow);
  process.env.BIBLE_TEST_NOW = LAUNCH.early;
  assert.equal((await submit(opt)).status, 410);
});
