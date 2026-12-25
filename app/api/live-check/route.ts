import { sendEmail } from "@/lib/ses";

export const runtime = "nodejs";

// POST /api/live-check { problems: string[], commit }: tools/live-check.mjs found something missing from a public
// page, so the owner gets an email. Public in proxy.ts, guarded by SHOTS_TOKEN (the GitHub Actions' token); it only
// ever writes to SUPPORT_OWNER_EMAIL.
export async function POST(req: Request) {
  const token = process.env.SHOTS_TOKEN;
  if (!token || req.headers.get("authorization") !== `Bearer ${token}`) return new Response("Unauthorized", { status: 401 });
  const to = (process.env.SUPPORT_OWNER_EMAIL || "").trim();
  if (!to) return new Response("SUPPORT_OWNER_EMAIL is not set", { status: 503 });
  const body = (await req.json().catch(() => null)) as { problems?: unknown; commit?: unknown } | null;
  const problems = Array.isArray(body?.problems) ? body.problems.filter((p): p is string => typeof p === "string").slice(0, 30).map((p) => p.slice(0, 300)) : [];
  if (!problems.length) return new Response("problems: a list of lines", { status: 400 });
  const commit = typeof body?.commit === "string" && /^[0-9a-f]{7,40}$/.test(body.commit) ? body.commit.slice(0, 7) : "";
  const text = [
    "Sul sito manca qualcosa che deve esserci:",
    "",
    ...problems.map((p) => `- ${p}`),
    "",
    commit ? `Versione controllata: ${commit}` : "",
    "Apri una sessione di Claude su funnnnels e incolla questa email.",
  ].join("\n");
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sent = await sendEmail({ to, subject: "Il sito ha perso un pezzo", text, html: `<pre style="font:15px/1.6 -apple-system,sans-serif;white-space:pre-wrap">${esc(text)}</pre>` });
  if ("skipped" in sent) return new Response(sent.skipped, { status: 503 });
  return Response.json({ ok: true });
}
