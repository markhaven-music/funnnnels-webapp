import { letter, type Recipient } from "@/lib/mail";
import type { Email } from "@/lib/ses";

// One link to the first video while the early-access list is open.
const VIDEO_1 = "https://m.thegrind.studio/free/bible/1";

export function confirmEmail(to: Recipient): Email {
  return letter({
    to,
    subject: "You're in",
    preheader: "December 21, 11 AM New York. You get in first.",
    body: `Hey {first_name},

You are on the list.

On December 21 the biggest drum pack we ever made comes out.

Everyone else gets it at 12 PM New York time but you get it at 11 AM, one hour before them.

At 11 AM, check your inbox for the link. If you miss the email, come back to the sign-up page and enter this email address.

While you wait, watch the first video. It shows you why your beats stay loops.

**[Watch](${VIDEO_1})**

You get 48 drum styles. Intro, verse, hook, switch-ups and outro, all in MIDI.

You drop one file in your DAW and you have the drums for a full song.`,
    track: { kind: "launch", ref: "bible-confirm" },
  });
}
