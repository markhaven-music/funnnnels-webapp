#!/usr/bin/env node
// MIDI DRUMS BIBLE Collector Box: builds the USB stick's contents and the one .zip TrepStar loads onto every stick
// (owner 2026-12-14, "Prepare it": TrepStar makes each box to order in the US, 16 GB stick in an Amaray case).
//
// On the stick: the 12 zips a pack buyer downloads (the pack, the Vault 1-5, the MP3 previews 1-5), the 2 launch bonuses
// (EXODUS, REVELATION), the SECRET folder (Secret USB.zip: 40 beats in 8 styles that are in no pack + 40 hooks,
// only on the stick) and READ ME. The zips stay zipped on the stick: 1.2 million loose MIDI files would take far more
// room than the 2.5 GB they weigh, because every small file uses a whole block of a USB stick.
//
// Needs R2 in .env.local (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET), Node 24, unzip, zip.
//   node tools/bible_usb.mjs [out dir] [path to reviewed Secret USB.zip]
// Then upload "<out>/MIDI DRUMS BIBLE - USB.zip" to the TrepStar project (USB Data Files).
import { createHash, createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BIBLE_RELEASE, PACK_PARTS, PART_FILES } from "../app/(funnels)/midi-drums-bible/parts.ts";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
for (const line of fs.existsSync(path.join(root, ".env.local")) ? fs.readFileSync(path.join(root, ".env.local"), "utf8").split("\n") : []) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { R2_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: accessKey, R2_SECRET_ACCESS_KEY: secret, R2_BUCKET: bucket } = process.env;
if (!account || !accessKey || !secret || !bucket) throw new Error("R2_* missing in .env.local");

const release = path.basename(BIBLE_RELEASE);
const build = path.join("/Volumes/T7/builds", "Bible-" + release);
const out = path.resolve(process.argv[2] ?? path.join(build, "USB"));
const extras = path.resolve(process.argv[3] ?? path.join(build, "Secret USB.zip"));
if (!fs.existsSync(extras)) throw new Error("Provide the approved Secret USB.zip for this release.");
const stick = path.join(out, "MIDI DRUMS BIBLE " + release);
fs.mkdirSync(stick, { recursive: true });

const KEYS = [
  BIBLE_RELEASE + "/MIDI DRUMS BIBLE.zip",
  ...PACK_PARTS.map((part) => PART_FILES[part]),
  BIBLE_RELEASE + "/EXODUS.zip",
  BIBLE_RELEASE + "/REVELATION.zip",
];
// Where each zip sits on the stick.
const place = (key) => {
  const name = path.basename(key);
  if (name === "MIDI DRUMS BIBLE.zip") return `1. MIDI DRUMS BIBLE (the pack)/${name}`;
  if (name.includes("The Vault")) return `2. The Vault/${name}`;
  if (name.includes("MP3 Previews")) return `3. MP3 Previews/${name}`;
  return `4. Launch Bonuses/${name === "EXODUS.zip" ? "Bonus #1 - EXODUS.zip" : "Bonus #2 - REVELATION.zip"}`;
};

// R2 presigned GET (AWS SigV4), as lib/r2.ts.
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const sha = (s) => createHash("sha256").update(s).digest("hex");
const hmac = (k, s) => createHmac("sha256", k).update(s).digest();
function signed(key, method = "GET", seconds = 3600) {
  const host = `${account}.r2.cloudflarestorage.com`;
  const p = `/${enc(bucket)}/${key.split("/").map(enc).join("/")}`;
  const amz = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const scope = `${amz.slice(0, 8)}/auto/s3/aws4_request`;
  const q = { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${accessKey}/${scope}`, "X-Amz-Date": amz, "X-Amz-Expires": String(seconds), "X-Amz-SignedHeaders": "host" };
  const qs = Object.keys(q).sort().map((k) => `${enc(k)}=${enc(q[k])}`).join("&");
  const req = [method, p, qs, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha(req)].join("\n");
  const k = hmac(hmac(hmac(hmac(`AWS4${secret}`, amz.slice(0, 8)), "auto"), "s3"), "aws4_request");
  return `https://${host}${p}?${qs}&X-Amz-Signature=${createHmac("sha256", k).update(sts).digest("hex")}`;
}

for (const key of KEYS) {
  const dest = path.join(stick, place(key));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const head = await fetch(signed(key, "HEAD"), { method: "HEAD" });
  if (!head.ok) throw new Error(`${key}: ${head.status}`);
  const size = Number(head.headers.get("content-length"));
  if (fs.existsSync(dest) && fs.statSync(dest).size === size) {
    console.log(`have  ${place(key)}`);
    continue;
  }
  process.stdout.write(`get   ${place(key)} (${(size / 1e6).toFixed(0)} MB) ... `);
  const res = await fetch(signed(key));
  if (!res.ok) throw new Error(`${key}: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(dest + ".part"));
  if (fs.statSync(dest + ".part").size !== size) throw new Error(`${key}: size differs, run again`);
  fs.renameSync(dest + ".part", dest);
  console.log("ok");
}

// Use the reviewed edition on disk so the bonus MIDI cannot drift on a rebuild.
const secretDir = path.join(stick, "5. SECRET (only on this stick)");
execFileSync("unzip", ["-oq", extras, "-d", secretDir]);

fs.writeFileSync(
  path.join(stick, "READ ME.txt"),
  `MIDI DRUMS BIBLE - COLLECTOR BOX
Grind Studio. One of 10.

1. Copy everything on this stick to your computer first. Unzip there, not on the stick.
2. 1. MIDI DRUMS BIBLE: the pack. 1,920 beats in 48 styles, every beat a full song, part by part, in MIDI.
   Start in "1. Full Song Beats": pick a style and drag FULL SONG (GM) onto a drum rack.\n   The MYSTERY folder has 240 transitions in 48 styles.
3. 2. The Vault: 28,800 more beats, in 6 zips. Club and Rave spans 4A and 4B.
4. 3. MP3 Previews: hear every pack beat before you open it.
5. 4. Launch Bonuses: #1 EXODUS (210 hip-hop beats) and #2 REVELATION (270 beats), beats that never came out.
6. 5. SECRET: open the SECRET folder inside for the USB exclusives.
   1. Secret MIDI Drums: 40 beats in 8 styles that are not in the pack (Jerk, Sexy Drill, Brazilian Phonk,
      Pluggnb, Afro Drill, Shatta, Bouyon, Hardstyle). Each beat as the pack has it: FULL SONG, its sections,
      More Sections, Parts (one instrument a file, the 808 in its key).
   2. Secret Hooks: 40 hooks, one for each secret beat, same key and tempo. Melody, Chords, Melody and Chords.
      Put the hook on a synth and the beat on a drum rack: the song is started.

The drums use the General MIDI notes (kick C1, snare D1, clap D#1, closed hat F#1, open hat A#1), the notes most drum
racks and kits already use. Any DAW. Royalty-free: use them in your songs and sell your songs.

ORACLE (tell it the speed and feeling of your song, get the beats that fit) is online, in your account.
Questions: support@thegrind.studio
`,
);

const zipPath = path.join(out, "MIDI DRUMS BIBLE - USB.zip");
const pending = zipPath + ".building.zip";
fs.rmSync(pending, { force: true });
execFileSync("zip", ["-0", "-r", "-q", "-X", pending, "READ ME.txt", "5. SECRET (only on this stick)", ...KEYS.map(place), "-x", "*.DS_Store", "*.part"], { cwd: stick, stdio: "inherit" });
fs.renameSync(pending, zipPath);
console.log(`\nThe stick: ${stick}\nFor TrepStar: ${zipPath} (${(fs.statSync(zipPath).size / 1e9).toFixed(2)} GB)`);
