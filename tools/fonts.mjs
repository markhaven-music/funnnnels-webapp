// The site's web fonts, kept in the repo: app/_fonts/files/*.woff2 and one
// stylesheet per font in app/_fonts/*.module.css. Run it only to add a font or
// a weight (add a line to FONTS first):
//
//   node tools/fonts.mjs
//
// It rewrites the whole folder from what Google serves today, so look at
// `git status` after: only the new font's files should show. A file of an old
// font that changed means Google released a new version of it: keep the old file
// (git checkout) unless the owner wants the new drawing.
//
// Why not next/font/google: it asks Google for the stylesheet during every
// build, and about one answer in ten names the files as
// fonts.gstatic.com/l/font?kit=…&skey=…&v=… instead of /s/<font>/<v>/<file>.woff2.
// Turbopack (Next 16.2.6) puts that address in an import's query, the "&" cut it
// in three, and the build dies: "next/font/google queries have exactly one
// entry". From 2026-12-09 to 12-15 that failed ten production builds. With the
// files here a build asks Google nothing.
//
// What it writes is what next/font/google wrote, rule for rule: the same
// families under the same names ("Poppins", "Poppins Fallback": landing.ts,
// lib/landingPopup.ts and others name them in their own CSS), every subset
// Google has with its unicode-range, the same stand-in face (docs/page-speed.md
// rule 13) and a .variable class that sets the font's CSS variable.
//
// Preloading is by file name, as Next does it for its own fonts: a page
// preloads the font files of its stylesheets that have ".p." in their name
// (and "-s" says a size-matched stand-in exists). So the latin file of a
// preloaded font is <name>-s.p.woff2 and every other file <name>-s.woff2; a
// font with preload: false uses a copy without ".p.".
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { getFallbackFontOverrideMetrics } = require("next/dist/compiled/@next/font/dist/google/get-fallback-font-override-metrics.js");

// One line per font a page uses. A page imports app/_fonts/<slug>-<weights>[-italic][-lazy].module.css
// and puts its .variable class on its <main>.
const FONTS = [
  { family: "Geist", weights: [300, 400, 500, 600, 700], variable: "--font-geist-sans" }, // app/layout.tsx
  { family: "Geist Mono", weights: [400, 500, 600], variable: "--font-geist-mono" }, // app/layout.tsx
  { family: "Cinzel", weights: [700, 900], variable: "--font-title" }, // midi-drums-bible
  { family: "Pirata One", weights: [400], variable: "--font-black" }, // midi-drums-bible
  { family: "Inter Tight", weights: [400, 500, 600, 700, 800], variable: "--font-tight" }, // famous-beats-bundle
  { family: "JetBrains Mono", weights: [700], variable: "--font-jet" }, // famous-beats-bundle
  { family: "Inter", weights: [400, 500, 600, 700, 800, 900], variable: "--font-inter", preload: false }, // famous-beats-bundle (order card)
  { family: "Poppins", weights: [700, 800], variable: "--font-display" }, // jazz-midi-pack
  { family: "Bebas Neue", weights: [400], variable: "--font-bebas" }, // top-hits-midi-bundle
  { family: "Anton", weights: [400], variable: "--font-anton" }, // top-hits-midi-bundle
  { family: "Inter", weights: [300, 400, 500, 600, 700, 800, 900], variable: "--font-inter" }, // top-hits-midi-bundle
  { family: "Open Sans", weights: [500, 700, 800], variable: "--font-opensans" }, // top-hits-midi-bundle
  { family: "Poppins", weights: [700], variable: "--font-poppins", preload: false }, // midi-drum-kit (order buttons)
  { family: "Poppins", weights: [400, 600, 700, 800], variable: "--font-poppins" }, // shop, midi-drum-kit thank-you
  { family: "Poppins", weights: [400, 500, 600, 700, 800], variable: "--font-poppins" }, // account
  { family: "Poppins", weights: [400, 700, 800], variable: "--font-poppins" }, // legal
  { family: "Instrument Serif", weights: [400], italic: true, variable: "--font-serif" }, // launch-kit pages ([slug])
  { family: "Inter Tight", weights: [500, 700], variable: "--font-inter-tight", preload: false }, // shop (glass buttons)
];

// Each family's copyright line (google/fonts, ofl/<family>/METADATA.pb), for app/_fonts/README.md.
// All of them are under the SIL Open Font License 1.1, which allows hosting the files.
const COPYRIGHT = {
  Geist: "Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font)",
  "Geist Mono": "Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font)",
  Cinzel: "Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel)",
  "Pirata One": "Copyright (c) 2012, Rodrigo Fuenzalida (hello@rfuenzalida.com), Nicolas Massi (nmassi@gmail.com), with Reserved Font Name 'Pirata'",
  Inter: "Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)",
  "Inter Tight": "Copyright 2022 The Inter Project Authors (https://github.com/rsms/inter-tight)",
  "JetBrains Mono": "Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)",
  Poppins: "Copyright 2020 The Poppins Project Authors (https://github.com/itfoundry/Poppins)",
  Anton: "Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont)",
  "Bebas Neue": "Copyright 2019 The Bebas Neue Project Authors (https://github.com/dharmatype/Bebas-Neue)",
  "Open Sans": "Copyright 2020 The Open Sans Project Authors (https://github.com/googlefonts/opensans)",
  "Instrument Serif": "Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif)",
};
for (const f of FONTS) if (!COPYRIGHT[f.family]) throw new Error(`Add ${f.family}'s copyright line to COPYRIGHT (and check its licence is OFL)`);

// The subset whose files a preloaded font preloads (next/font's `subsets: ["latin"]`).
const PRELOADED = ["latin"];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "app/_fonts");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/104.0.0.0 Safari/537.36";
const slug = (family) => family.toLowerCase().replace(/ /g, "-");
const cssName = (f) => `${slug(f.family)}-${f.weights.join("-")}${f.italic ? "-italic" : ""}${f.preload === false ? "-lazy" : ""}.module.css`;

// Google's stylesheet for a font, as next/font/google asked for it.
async function stylesheet(f) {
  const variants = f.italic ? f.weights.flatMap((w) => [`0,${w}`, `1,${w}`]).sort() : f.weights.map(String);
  const url = `https://fonts.googleapis.com/css2?family=${f.family.replace(/ /g, "+")}:${f.italic ? "ital,wght" : "wght"}@${variants.join(";")}&display=swap`;
  for (let i = 0; i < 20; i++) {
    const css = await (await fetch(url, { headers: { "User-Agent": UA } })).text();
    // The answer that broke the builds: ask again for the one with plain file addresses.
    if (!/url\([^)]*[?&]/.test(css) && css.includes("@font-face")) return css;
  }
  throw new Error(`Google keeps answering with kit addresses for ${f.family}`);
}

const faces = (css) =>
  [...css.matchAll(/\/\* ([a-z0-9-]+) \*\/\s*@font-face\s*\{([^}]*)\}/g)].map(([, subset, body]) => {
    const get = (prop) => body.match(new RegExp(`${prop}:\\s*([^;]+);`))?.[1].trim();
    return { subset, style: get("font-style"), weight: get("font-weight"), range: get("unicode-range"), url: body.match(/url\(([^)]+)\)/)[1] };
  });

// 129.7 → "129.7", 0 → "0.0": the stand-in face's numbers as Next wrote them.
const pct = (v) => {
  const n = parseFloat(v);
  return `${Number.isInteger(n) ? n.toFixed(1) : n}%`;
};

const sheets = [];
for (const f of FONTS) sheets.push({ f, faces: faces(await stylesheet(f)) });

// A file's name: <font>-<subset>[-<weight>][-italic]. A variable font is one file for all its weights.
const weightsOf = {};
for (const { f, faces: list } of sheets) for (const x of list) ((weightsOf[x.url] ??= new Set()).add(x.weight));
const nameOf = {};
const urlOf = {};
for (const { f, faces: list } of sheets) {
  for (const x of list) {
    const name = `${slug(f.family)}-${x.subset}${weightsOf[x.url].size > 1 ? "" : `-${x.weight}`}${x.style === "italic" ? "-italic" : ""}`;
    if (urlOf[name] && urlOf[name] !== x.url) throw new Error(`Two files would be called ${name}: ${urlOf[name]} and ${x.url}`);
    urlOf[name] = x.url;
    nameOf[x.url] = name;
  }
}

fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(path.join(dir, "files"), { recursive: true });
const bytes = {};
const written = new Set();
async function file(url, preload) {
  const name = `${nameOf[url]}-s${preload ? ".p" : ""}.woff2`;
  if (!written.has(name)) {
    bytes[url] ??= Buffer.from(await (await fetch(url)).arrayBuffer());
    if (bytes[url].subarray(0, 4).toString() !== "wOF2") throw new Error(`${url} is not a woff2 file`);
    fs.writeFileSync(path.join(dir, "files", name), bytes[url]);
    written.add(name);
  }
  return name;
}

for (const { f, faces: list } of sheets) {
  const m = getFallbackFontOverrideMetrics(f.family);
  if (!m) throw new Error(`Next has no stand-in numbers for ${f.family}`);
  let css = `/* ${f.family} ${f.weights.join(", ")}${f.italic ? ", with italics" : ""}${f.preload === false ? ", not preloaded" : ""}. Written by tools/fonts.mjs: change it there. */\n`;
  for (const x of list) {
    const name = await file(x.url, f.preload !== false && PRELOADED.includes(x.subset));
    css += `/* ${x.subset} */\n@font-face {\n  font-family: '${f.family}';\n  font-style: ${x.style};\n  font-weight: ${x.weight};\n  font-display: swap;\n  src: url(./files/${name}) format('woff2');\n  unicode-range: ${x.range};\n}\n`;
  }
  css += `@font-face {\n  font-family: '${f.family} Fallback';\n  src: local("${m.fallbackFont}");\n  ascent-override: ${pct(m.ascentOverride)};\n  descent-override: ${pct(m.descentOverride)};\n  line-gap-override: ${pct(m.lineGapOverride)};\n  size-adjust: ${pct(m.sizeAdjust)};\n}\n`;
  css += `.variable {\n  ${f.variable}: "${f.family}", "${f.family} Fallback";\n}\n`;
  fs.writeFileSync(path.join(dir, cssName(f)), css);
  console.log(`${cssName(f)}: ${list.length} faces`);
}
fs.writeFileSync(
  path.join(dir, "README.md"),
  `# The site's web fonts

Written by \`tools/fonts.mjs\` (read its first lines): do not edit by hand. The woff2 files are
Google Fonts' own, as \`next/font/google\` downloaded them at every build until 2026-12-15.

Every family is under the [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/):

${[...new Set(FONTS.map((f) => f.family))].sort().map((family) => `- ${family}: ${COPYRIGHT[family]}`).join("\n")}
`,
);
console.log(`${written.size} files, ${Math.round([...written].reduce((n, w) => n + fs.statSync(path.join(dir, "files", w)).size, 0) / 1024)} KB`);
