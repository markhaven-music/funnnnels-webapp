import { dueBibleEmail, type BibleEmail } from "@/lib/bibleEmails";
import { activeInvites, invitePath, INVITE_FIELDS, SERIES, type Access } from "@/lib/bibleInvites";
import { KIT_HOME } from "@/lib/liveUrl";
import { supabase } from "@/lib/supabase";
import { addDays, dayIn, startOfDay } from "@/lib/tz";

const NY = "America/New_York";
const H = 3_600_000;

export function bibleMessage(access: Access, step: BibleEmail) {
  // The two sample ZIPs are public. Everything else exchanges a personal
  // invitation for an HttpOnly cookie, then opens a clean URL.
  const path = step.path.startsWith("/free/download/") ? step.path : invitePath(access.id, step.path, "email");
  const link = new URL(path, KIT_HOME);
  link.searchParams.set("utm_source", "email");
  link.searchParams.set("utm_medium", "launch");
  link.searchParams.set("utm_campaign", "bible-series");
  link.searchParams.set("utm_content", step.id);
  return { ref: SERIES + "-" + step.id, subject: step.subject, body: step.body.replace("{invite}", link.href) };
}

// Each run reads just the relevant cohorts. On a missed run we have the rest
// of that hour, never a backlog of obsolete offers. Claiming/deduplication
// stays in the same sendOnce routine as all the existing launch emails.
export async function* bibleDeliveries(now: number) {
  const db = supabase();
  const day = dayIn(now, NY);
  const hour = Number(new Date(now).toLocaleString("en-US", { timeZone: NY, hour: "numeric", hourCycle: "h23" }));
  const days = hour === 10 ? [7,12,14,16,19] : hour === 11 ? [20,21,22,23,25,26] : hour === 12 ? [20] : hour === 21 ? [26] : [];
  const ranges = [[now - 3 * H, now - 2 * H + 1], ...days.map(d =>
    [startOfDay(addDays(day, -d), NY), startOfDay(addDays(day, 1 - d), NY)])];
  const windows = ranges.map(([a,b]) => "and(created_at.gte." + new Date(a).toISOString() + ",created_at.lt." + new Date(b).toISOString() + ")").join(",");
  const batch = 30;
  for (let from = 0; ; from += batch) {
    const { data: rows, error } = await db.from("launch_signups").select(INVITE_FIELDS)
      .eq("launch", SERIES).or(windows).order("id").range(from, from + batch - 1);
    if (error) throw error;
    if (!rows.length) return;
    const active = await activeInvites(rows, now);
    const due = active.flatMap(access => {
      const step = dueBibleEmail(access.series, now);
      return step ? [{ access, step }] : [];
    });
    if (due.length) {
      const emails = due.map(d => d.access.email);
      const [contacts, sent] = await Promise.all([
        db.from("contacts").select("email,name,lang,tags").in("email", emails).eq("status", "subscribed"),
        db.from("email_sends").select("email,ref").eq("kind", "launch").in("email", emails).in("ref", [...new Set(due.map(d => SERIES + "-" + d.step.id))]),
      ]);
      if (contacts.error || sent.error) throw contacts.error || sent.error;
      for (const { access, step } of due) {
        const to = contacts.data?.find(c => c.email === access.email);
        if (!to || to.tags?.includes("buyer-midi-drums-bible") || to.tags?.includes("owns-midi-drums-bible")) continue;
        const message = bibleMessage(access, step);
        if (sent.data?.some(r => r.email === to.email && r.ref === message.ref)) continue;
        yield { to, ...message };
      }
    }
    if (rows.length < batch) return;
  }
}
