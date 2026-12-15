import { Cinzel, Pirata_One } from "next/font/google";

// The MIDI DRUMS BIBLE brand (owner 2026-12-15, "come up with a brand for the product"): section titles cut like an
// inscription (Cinzel), names and numbers in blackletter like the boxes' gold-foil wordmark (Pirata One). The body
// stays Geist, the button stays Poppins (../jazz-midi-pack/fonts.ts).
export const title = Cinzel({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-title" });
export const black = Pirata_One({ subsets: ["latin"], weight: "400", variable: "--font-black" });
