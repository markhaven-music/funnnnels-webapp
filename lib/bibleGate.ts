import { cookies } from "next/headers";
import { launchNow } from "@/app/free/bible/launch";
import { readSession, SESSION_COOKIE } from "@/lib/account";
import { INVITE_COOKIE, invitationFor, readInvite } from "@/lib/bibleInvites";
import { canBuy } from "@/lib/bibleSeries";

// Nothing supplied by a form, a preview URL or the old launch list establishes
// identity. The authenticated account is also a way back after changing devices.
export async function bibleAccess() {
  const jar = await cookies();
  const id = readInvite(jar.get(INVITE_COOKIE)?.value);
  const email = readSession(jar.get(SESSION_COOKIE)?.value)?.e;
  if (!id && !email) return null;
  try {
    const invited = id ? await invitationFor(id) : null;
    return invited ?? (email ? await invitationFor(email) : null);
  } catch {
    console.error("Could not verify BIBLE invitation");
    return null;
  }
}

export async function bibleCheckoutError(email: string) {
  const access = await bibleAccess();
  if (!access || !canBuy(access.series, launchNow())) {
    return { error: "This checkout requires an open invitation. Check your GRIND STUDIO account." };
  }
  if (access.email !== email.trim().toLowerCase()) {
    return { error: "Use the same email address you used for your GRIND STUDIO purchase." };
  }
  return null;
}
