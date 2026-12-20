import { SMS_CONSENT, SMS_LIST } from "@/app/free/bible/smsConsent";
import { biblePhone } from "@/lib/biblePhone";
import { after, NextResponse } from "next/server";
import { confirmEmail } from "@/app/free/bible/confirmEmail";
import { sendEmail } from "@/lib/ses";
import { isEmail, upsertContact } from "@/lib/contacts";
import { supabase } from "@/lib/supabase";
import { LAUNCH, launchNow } from "@/app/free/bible/launch";

export const runtime = "nodejs";

// Early access always works without a mobile number. Never convert a legacy checkbox into a new opt-in.
export async function POST(req: Request) {
  if (launchNow() >= Date.parse(LAUNCH.early)) {
    return NextResponse.json({ error: "The list has closed. Visit the MIDI DRUMS BIBLE page." }, { status: 410 });
  }
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (!b || typeof b !== "object") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (b.company) return NextResponse.json({ ok: true }); // honeypot
  const email = String(b.email ?? "").trim().toLowerCase();
  const name = String(b.name ?? "").trim().slice(0, 80) || null;
  if (!isEmail(email)) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  const phone = b.sms === true && b.consent === SMS_CONSENT ? biblePhone(b.phone, b.country) : null;
  if (b.sms === true && !phone) {
    return NextResponse.json({ error: "Check your mobile number and country code, or uncheck texts to join by email." }, { status: 400 });
  }
  try {
    const contact = await upsertContact({ email, name: name ?? undefined, source: "bible-waitlist", tags: ["bible-waitlist"] });
    const db = supabase();
    const src = b.src && typeof b.src === "object" ? Object.entries(b.src) : [];
    const utm = Object.fromEntries(src.filter(([k,v]) => /^(utm_(source|medium|campaign|content|term)|fbclid|gclid|campaign_id|adset_id|ad_id)$/.test(k) && typeof v === "string" && v.length <= 500));
    const signup = {
      email, name, utm, page: typeof b.page === "string" ? b.page.split(/[?#]/)[0].slice(0, 300) : null,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    };
    const unique = { onConflict: "launch,email", ignoreDuplicates: true };
    const { data, error } = await db.from("launch_signups")
      .upsert({ ...signup, launch: LAUNCH.key }, unique).select("id");
    if (error) throw error;
    const joined = Boolean(data?.length);
    if (joined && contact?.status === "subscribed") {
      const to = { email, name: contact.name ?? name };
      after(() => sendEmail(confirmEmail(to)).catch(() => console.error("bible: confirmation failed")));
    }

    // One opt-in per email. A repeat submission cannot silently replace a number.
    let warning = "";
    if (phone) {
      try {
        const { data: previous, error: lookup } = await db.from("launch_signups").select("phone")
          .eq("email", email).in("launch", [LAUNCH.key, SMS_LIST]);
        if (lookup || !previous?.length) throw new Error("signup lookup failed");
        if (previous.some((row) => row.phone && row.phone !== phone.number)) {
          warning = "Your email access is saved. To change the number, contact support@thegrind.studio.";
        } else {
          const saved = await db.from("launch_signups").upsert({
            ...signup, launch: SMS_LIST, phone: phone.number, sms_consent: true, consent_text: SMS_CONSENT,
          }, unique);
          if (saved.error) throw saved.error;
        }
      } catch {
        console.error("bible: optional text signup failed");
        warning = "Your email access is saved. We couldn't save the text request. You can try again with the same email.";
      }
    }
    return NextResponse.json({ ok: true, joined, warning });
  } catch {
    console.error("bible: signup failed");
    return NextResponse.json({ error: "We couldn't save you just now. Try again in a minute." }, { status: 503 });
  }
}
