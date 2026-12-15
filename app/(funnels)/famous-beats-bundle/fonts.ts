import tight from "@/app/_fonts/inter-tight-400-500-600-700-800.module.css";
import jet from "@/app/_fonts/jetbrains-mono-700.module.css";
import inter from "@/app/_fonts/inter-400-500-600-700-800-900-lazy.module.css";

// The landing's fonts (grind-studio-landing-pages, theme "aurora"), files in
// app/_fonts (tools/fonts.mjs): Inter Tight 400 to 800 for everything (--font-tight),
// JetBrains Mono 700 for the countdown (--font-jet).
export { tight, jet };

export const fontVars = [tight.variable, jet.variable].join(" ");

// The MIDI Drum Kit order form's face (Inter, as ../top-hits-midi-bundle/fonts.ts
// has it), for the checkout card this page borrows (order.module.css .dkForm).
// Not preloaded: the card sits under the product picture, and the picture paints first.
// Inter 400 to 900 as --font-inter.
export { inter };
