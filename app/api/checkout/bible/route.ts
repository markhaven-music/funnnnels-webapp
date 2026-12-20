import { after, NextResponse } from "next/server";
import { confirmEmail } from "@/app/free/bible/confirmEmail";
import { sendEmail } from "@/lib/ses";
import { isEmail, upsertContact } from "@/lib/contacts";
import { supabase } from "@/lib/supabase";
import { LAUNCH, launchNow } from "@/app/free/bible/launch";

export const runtime = "nodejs";

// Email only. Keep the original signup and any historical consent unchanged on repeat visits.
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
  if (b.company) return NextResponse.json({ ok: true }); // honeypot
  const email = String(b.email ?? "").trim().toLowerCase();
  const name = String(b.name ?? "").trim().slice(0, 80) || null;
  if (!isEmail(email)) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  try {
    const contact = await upsertContact({ email, name: name ?? undefined, source: "bible-waitlist", tags: ["bible-waitlist"] });
    const utm = b.src && typeof b.src === "object" ? b.src : null;
    const { error } = await supabase()
      .from("launch_signups")
      .upsert(
        {
          launch: LAUNCH.key, email, name,
          page: typeof b.page === "string" ? b.page.slice(0, 300) : null, utm,
          ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
        },
        { onConflict: "launch,email", ignoreDuplicates: true },
      );
    if (error) throw error;
    // The "You're in" email (Cymatics-style confirmation), not to people who unsubscribed.
    if (contact?.status === "subscribed") {
      const to = { email, name: contact?.name ?? name };
      after(() => sendEmail(confirmEmail(to)).catch((err) => console.error("bible: confirmation failed", err)));
    }
  } catch (err) {
    console.error("bible: signup failed", err);
    return NextResponse.json({ error: "We couldn't save you just now. Try again in a minute." }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
