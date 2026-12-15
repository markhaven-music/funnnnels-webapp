import poppins from "@/app/_fonts/poppins-700-lazy.module.css";

// The sales page's button face (Poppins 700), for the order page's buttons (./order.module.css .cta).
// Not preloaded: the build shares its stylesheet with the TOP HITS order page, which
// would preload it for nothing; a browser fetches it only where a button uses it.
// A file in app/_fonts (tools/fonts.mjs), as --font-poppins.
export { poppins };
