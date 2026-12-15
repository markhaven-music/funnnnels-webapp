import poppins from "@/app/_fonts/poppins-400-600-700-800.module.css";
import interTight from "@/app/_fonts/inter-tight-500-700-lazy.module.css";

// The funnels' face, as on the homepage: the shop, its cart and the home are
// one store. Poppins 400, 600, 700 and 800 as --font-poppins, files in
// app/_fonts (tools/fonts.mjs) with a size-matched fallback, so headlines
// don't jump (docs/page-speed.md rule 13).
export { poppins };

// The brand kit's glass buttons (components/ui/GlassButton.tsx) are set in it.
// Not preloaded: the hero picture (the LCP) gets the bandwidth first, and the
// buttons swap in from the size-matched fallback without moving. 500 = the
// second line, 700 = the label (800, the price chip, isn't used in the store).
// Inter Tight as --font-inter-tight.
export { interTight };
