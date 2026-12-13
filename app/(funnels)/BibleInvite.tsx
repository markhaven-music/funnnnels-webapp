import { LAUNCH } from "@/app/free/bible/launch";

// Bottom of every funnel's thank-you page until the MIDI DRUMS BIBLE list gets in
// (LAUNCH.early): a buyer who just paid is the warmest person we have, so we invite
// them to the early-access list (owner 2026-12-13, "push the list"). Inline styles so
// it looks the same on every funnel's thank-you page; below the downloads, never above.
export function BibleInvite({ from }: { from: string }) {
  if (Date.now() >= Date.parse(LAUNCH.early)) return null;
  const href = `/free/bible/notify?utm_source=thankyou&utm_medium=funnel&utm_campaign=${encodeURIComponent(from)}`;
  return (
    <section
      style={{
        background: "#0b0b0b", color: "#fff", padding: "40px 22px", margin: "48px auto 0",
        maxWidth: 640, textAlign: "center", borderRadius: 6,
      }}
    >
      <p style={{ fontSize: 13, letterSpacing: 2, textTransform: "uppercase", opacity: 0.7, margin: 0 }}>December 21</p>
      <h2 style={{ fontSize: 28, lineHeight: 1.15, margin: "10px 0 12px", fontWeight: 800 }}>
        Your drums will never sound
        <br />
        like a beginner&apos;s again.
      </h2>
      <p style={{ fontSize: 17, lineHeight: 1.5, margin: "0 auto 22px", maxWidth: 460, opacity: 0.9 }}>
        On December 21 we drop the MIDI DRUMS BIBLE: the drums of 48 styles, built the way hits are built.
        The list gets in one hour before everyone else.
      </p>
      <a
        href={href}
        style={{
          display: "inline-block", background: "#fff", color: "#000", fontWeight: 800, fontSize: 18,
          padding: "16px 30px", borderRadius: 6, textDecoration: "none",
        }}
      >
        Get early access →
      </a>
    </section>
  );
}
