import bebas from "@/app/_fonts/bebas-neue-400.module.css";
import anton from "@/app/_fonts/anton-400.module.css";
import inter from "@/app/_fonts/inter-300-400-500-600-700-800-900.module.css";
import openSans from "@/app/_fonts/open-sans-500-700-800.module.css";

// The ClickFunnels page's fonts, files in app/_fonts (tools/fonts.mjs): Bebas Neue 400
// (--font-bebas), Anton 400 (--font-anton), Inter 300 to 900 (--font-inter),
// Open Sans 500, 700 and 800 (--font-opensans).
export { bebas, anton, inter, openSans };

export const fontVars = [bebas.variable, anton.variable, inter.variable, openSans.variable].join(" ");
