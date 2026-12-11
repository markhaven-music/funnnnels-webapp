// The MIDI DRUMS BIBLE downloads in 11 zips (2026-12-11), because the whole thing (1,206,210 MIDI files plus
// 1,920 mp3 previews, 2.3 GB zipped) is too big for one: every zip streams from our own domain through
// one function call (lib/catalog.ts deliver, 800 s, resumable with Range), so each stays under 340 MB (Vault 4, Club and Rave, is the biggest at 335 MB).
//   pack        MIDI DRUMS BIBLE.zip: the 1,920 beats (Full Song Beats, Build Your Own, Fills), READ ME, STYLE GUIDE
//   vault-<n>   The Vault: beats 041 to 640 of every style, 28,800 more beats, 5 zips by family
//   previews-<n> one mp3 per pack beat, 5 zips by family
// Built by ~/Desktop/MIDI Drum Kit 2 Tools/bible_release.py (same 5 parts, same names) from the pack and the Vault
// on the T7; uploaded to R2 under midi-drums-bible/. Every buyer of the pack gets all of them (funnel.ts unlocked).

const FAMILIES = [
  { name: "Trap", beats: 6600, vaultMb: 243, previewsMb: 221 },
  { name: "Hip-Hop", beats: 6000, vaultMb: 230, previewsMb: 248 },
  { name: "Latin, Caribbean and Afro", beats: 5400, vaultMb: 224, previewsMb: 235 },
  { name: "Club and Rave", beats: 8400, vaultMb: 335, previewsMb: 285 },
  { name: "Band", beats: 2400, vaultMb: 91, previewsMb: 107 },
] as const;

const zip = (kind: string, i: number) => `midi-drums-bible/MIDI DRUMS BIBLE - ${kind} ${i + 1} - ${FAMILIES[i].name}.zip`;

/** The file keys a pack order unlocks besides the pack itself, in the order the downloads list them. */
export const PACK_PARTS = [...FAMILIES.map((_, i) => `vault-${i + 1}`), ...FAMILIES.map((_, i) => `previews-${i + 1}`)];

/** Where each part is in R2. */
export const PART_FILES: Record<string, string> = Object.fromEntries(
  FAMILIES.flatMap((_, i) => [
    [`vault-${i + 1}`, zip("The Vault", i)],
    [`previews-${i + 1}`, zip("MP3 Previews", i)],
  ]),
);

/** What the download buttons call them. */
export const PART_NAMES: Record<string, string> = Object.fromEntries(
  FAMILIES.flatMap((f, i) => [
    [`vault-${i + 1}`, `The Vault ${i + 1}/5: ${f.name}, ${f.beats.toLocaleString("en-US")} more beats (${f.vaultMb} MB)`],
    [`previews-${i + 1}`, `MP3 Previews ${i + 1}/5: ${f.name} (${f.previewsMb} MB)`],
  ]),
);
