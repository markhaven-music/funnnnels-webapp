// Draws what the email countdown is made of (lib/emailClock.ts) into lib/emailClockArt.ts: the background and the ten
// digits, as 32-colour pixels. Run it from the project root after a change of look: node tools/email_clock.mjs
// Needs Google Chrome (it draws the page's own fonts) and sharp.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import sharp from "sharp";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const dir = mkdtempSync(join(tmpdir(), "clock-"));
const K = 2; // drawn at twice the size it is shown at, for sharp screens
const W = 480, H = 158, CELL = 98, GAP = 10, TOP = 40, CH = 82, DW = 28, DH = 46, DY = TOP + 8;
const left = (W - 4 * CELL - 3 * GAP) / 2;
const digitX = [0, 1, 2, 3].flatMap((i) => { const c = left + i * (CELL + GAP) + CELL / 2; return [c - DW, c]; });
const font = (name) => {
  const css = readFileSync(`app/_fonts/${name}.module.css`, "utf8");
  const files = [...css.matchAll(/url\(["']?([^"')]+\.woff2)/g)].map((m) => m[1].replace(/^\.\//, ""));
  const latin = files.find((f) => /latin(?!-ext)/.test(f)) ?? files.at(-1);
  return `data:font/woff2;base64,${readFileSync(join("app/_fonts", latin)).toString("base64")}`;
};
const css = `@font-face{font-family:P;src:url(${font("pirata-one-400")})}@font-face{font-family:C;src:url(${font("cinzel-700-900")});font-weight:700 900}
*{box-sizing:border-box;margin:0}body{background:#0d0b08;width:${W}px;position:relative;overflow:hidden}
.t{position:absolute;left:0;width:100%;text-align:center;font:700 14px/1 C;letter-spacing:.2em;color:#efe6d3}
.c{position:absolute;top:${TOP}px;width:${CELL}px;height:${CH}px;background:#1a1712;border-radius:4px}
.c small{position:absolute;bottom:9px;width:100%;text-align:center;font:700 11px/1 C;letter-spacing:.14em;color:#c9bfae}
.d{position:absolute;width:${DW}px;height:${DH}px;background:#1a1712;color:#7fd667;font:400 46px/${DH}px P;text-align:center}`;
const shot = async (name, w, h, body) => {
  const page = join(dir, name + ".html"), png = join(dir, name + ".png");
  writeFileSync(page, `<!doctype html><style>${css}</style><body style="width:${w}px;height:${h}px">${body}`);
  execFileSync(CHROME, ["--headless=new", "--hide-scrollbars", "--disable-gpu", `--user-data-dir=${join(dir, "p")}`, `--force-device-scale-factor=${K}`, `--window-size=${Math.max(w, 600)},${Math.max(h, 700)}`, "--virtual-time-budget=2000", `--screenshot=${png}`, "file://" + page], { stdio: "ignore" });
  return sharp(png).extract({ left: 0, top: 0, width: w * K, height: h * K }).removeAlpha().raw().toBuffer();
};
const base = await shot("base", W, H, `<p class="t" style="top:15px">SALES CLOSE IN</p>${["DAYS", "HOURS", "MIN", "SEC"].map((x, i) => `<div class="c" style="left:${left + i * (CELL + GAP)}px"><small>${x}</small></div>`).join("")}<p class="t" style="top:135px;font-size:11px;letter-spacing:.14em;color:#d9b56c">DECEMBER 27 · MIDNIGHT NEW YORK</p>`);
const digits = await shot("digits", DW, DH * 10, [...Array(10).keys()].map((n) => `<div class="d" style="left:0;top:${n * DH}px">${n}</div>`).join(""));

// 32 colours: ramps from each background to each ink, so the letters' soft edges stay soft.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (a, b, n) => Array.from({ length: n }, (_, i) => hex(a).map((v, k) => Math.round(v + ((hex(b)[k] - v) * (i + 1)) / n)));
const palette = [hex("#0d0b08"), hex("#1a1712"), ...ramp("#1a1712", "#7fd667", 10), ...ramp("#0d0b08", "#efe6d3", 8), ...ramp("#0d0b08", "#d9b56c", 6), ...ramp("#1a1712", "#c9bfae", 6)];
if (palette.length !== 32) throw new Error(`${palette.length} colours`);
const index = (raw) => {
  const out = Buffer.alloc(raw.length / 3);
  const seen = new Map();
  for (let i = 0; i < out.length; i++) {
    const [r, g, b] = raw.subarray(i * 3, i * 3 + 3), key = (r << 16) | (g << 8) | b;
    let best = seen.get(key);
    if (best === undefined) {
      let d = Infinity;
      palette.forEach((p, k) => { const e = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (e < d) { d = e; best = k; } });
      seen.set(key, best);
    }
    out[i] = best;
  }
  return deflateSync(out, { level: 9 }).toString("base64");
};
const art = { width: W * K, height: H * K, digitW: DW * K, digitH: DH * K, digitY: DY * K, digitX: digitX.map((x) => x * K), palette, base: index(base), digits: index(digits) };
writeFileSync("lib/emailClockArt.ts", `// Made by tools/email_clock.mjs. Don't edit by hand.\nexport const ART = ${JSON.stringify(art)};\n`);
rmSync(dir, { recursive: true, force: true });
console.log("lib/emailClockArt.ts", JSON.stringify(art).length, "bytes");
