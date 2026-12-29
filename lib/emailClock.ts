import { inflateSync } from "node:zlib";
import { addDays, dayIn, startOfDay } from "@/lib/tz";
import { ART } from "./emailClockArt";

// The countdown in the launch emails: a GIF drawn when the email is opened, so it shows the time left at that
// moment and ticks for 90 seconds (owner 2026-12-24: "devi mettere il countdown sulla pagina e sulle email").
// The background and the ten digits are drawn once by tools/email_clock.mjs (./emailClockArt.ts); here they are only
// copied into frames, so an open costs a few milliseconds and no image library.
// In an email's text: [countdown: bible] on its own line (lib/mail.ts).

type Clock = { close: string; words: string; cohort?: boolean };
export const CLOCKS: Record<string, Clock> = {
  // app/free/bible/launch.ts LAUNCH.close
  bible: { close: "2026-12-28T05:00:00Z", words: "Sales close December 27 at midnight, New York time." },
};

const NY = "America/New_York";

// Shared by everyone with the same last day. The image carries no invite or buyer data.
export const bibleClockId = (close: number) => `bible-${dayIn(close - 1, NY)}`;

export function emailClock(id: string): Clock | undefined {
  if (Object.hasOwn(CLOCKS, id)) return CLOCKS[id];
  const lastDay = /^bible-(20\d{2}-\d{2}-\d{2})$/.exec(id)?.[1];
  if (!lastDay) return;
  const day = Date.parse(lastDay);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== lastDay) return;
  const date = new Date(day).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
  return {
    close: new Date(startOfDay(addDays(lastDay, 1), NY)).toISOString(),
    words: `Your invitation closes at the end of ${date}, New York time.`,
    cohort: true,
  };
}

const { width: W, height: H, palette, digitW: DW, digitH: DH, digitY: Y, digitX: X } = ART;
const FRAMES = 90;
let art: { base: Buffer; digits: Buffer } | null = null;

/** days, hours, minutes, seconds as eight digits. */
export function clockDigits(ms: number): number[] {
  const s = Math.max(0, Math.floor(ms / 1000));
  const parts = [Math.min(99, Math.floor(s / 86_400)), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
  return parts.flatMap((n) => [Math.floor(n / 10), n % 10]);
}

/** GIF's LZW, with codes of 5 bits and up (32 colours). */
function lzw(px: Uint8Array): Buffer {
  const MIN = 5;
  const CLEAR = 1 << MIN;
  const out: number[] = [];
  let bits = 0;
  let held = 0;
  let size = MIN + 1;
  const put = (code: number) => {
    held |= code << bits;
    bits += size;
    while (bits >= 8) {
      out.push(held & 255);
      held >>>= 8;
      bits -= 8;
    }
  };
  let table = new Map<number, number>();
  let next = CLEAR + 2;
  put(CLEAR);
  let run = px[0];
  for (let i = 1; i < px.length; i++) {
    const key = (run << 5) | px[i];
    const known = table.get(key);
    if (known !== undefined) {
      run = known;
      continue;
    }
    put(run);
    if (next === 4096) {
      put(CLEAR);
      table = new Map();
      next = CLEAR + 2;
      size = MIN + 1;
    } else {
      if (next === 1 << size) size++;
      table.set(key, next++);
    }
    run = px[i];
  }
  put(run);
  put(CLEAR + 1);
  if (bits > 0) out.push(held & 255);
  const parts: Buffer[] = [Buffer.from([MIN])];
  for (let i = 0; i < out.length; i += 255) {
    const block = out.slice(i, i + 255);
    parts.push(Buffer.from([block.length, ...block]));
  }
  parts.push(Buffer.from([0]));
  return Buffer.concat(parts);
}

const u16 = (n: number) => [n & 255, n >> 8];

/** The GIF for `ms` milliseconds left: one frame a second, played once. */
export function clockGif(ms: number, cohort = false): Buffer {
  // The original 158px artwork has “DECEMBER 27” in its bottom 28px (tools/email_clock.mjs).
  // Crop that footer for each new cohort and put its actual date in live text below the GIF.
  const height = cohort ? Math.round(H * 130 / 158) : H;
  art ??= { base: inflateSync(Buffer.from(ART.base, "base64")), digits: inflateSync(Buffer.from(ART.digits, "base64")) };
  const { base, digits } = art;
  const draw = (into: Uint8Array, stride: number, x0: number, y0: number, d: number) => {
    for (let y = 0; y < DH; y++) into.set(digits.subarray((d * DH + y) * DW, (d * DH + y + 1) * DW), (y0 + y) * stride + x0);
  };
  const image = (x: number, y: number, w: number, h: number, px: Uint8Array, delay: number) =>
    Buffer.concat([Buffer.from([0x21, 0xf9, 4, 4, ...u16(delay), 0, 0, 0x2c, ...u16(x), ...u16(y), ...u16(w), ...u16(h), 0]), lzw(px)]);

  let now = clockDigits(ms);
  const screen = new Uint8Array(base.subarray(0, W * height));
  now.forEach((d, i) => draw(screen, W, X[i], Y, d));
  // Screen: W x H, a global table of 32 colours.
  const out: Buffer[] = [Buffer.from("GIF89a"), Buffer.from([...u16(W), ...u16(height), 0b11110100, 0, 0]), Buffer.from(palette.flat()), image(0, 0, W, height, screen, 100)];
  for (let f = 1; f < FRAMES && ms - f * 1000 >= 0; f++) {
    const then = clockDigits(ms - f * 1000);
    // Only the part that changes is drawn again: one box around the digits that are different.
    const changed = then.flatMap((d, i) => (d === now[i] ? [] : [i]));
    changed.forEach((i) => draw(screen, W, X[i], Y, then[i]));
    const x = X[changed[0]];
    const w = X[changed[changed.length - 1]] + DW - x;
    const px = new Uint8Array(w * DH);
    for (let y = 0; y < DH; y++) px.set(screen.subarray((Y + y) * W + x, (Y + y) * W + x + w), y * w);
    out.push(image(x, Y, w, DH, px, 100));
    now = then;
  }
  out.push(Buffer.from([0x3b]));
  return Buffer.concat(out);
}
