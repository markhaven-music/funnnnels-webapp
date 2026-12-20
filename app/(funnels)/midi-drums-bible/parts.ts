// Five families. Club and Rave has two independent Vault downloads.
export const BIBLE_RELEASE = "midi-drums-bible/20261220";

const FAMILIES = [
  { name: "Trap", beats: 6600, vaultMb: 261, previewsMb: 218 },
  { name: "Hip-Hop", beats: 6000, vaultMb: 253, previewsMb: 246 },
  { name: "Latin, Caribbean and Afro", beats: 5400, vaultMb: 244, previewsMb: 234 },
  { name: "Club and Rave", beats: 8400, vaultMb: 183, previewsMb: 282 },
  { name: "Band", beats: 2400, vaultMb: 102, previewsMb: 106 },
] as const;

const parts = FAMILIES.flatMap((f, i) => {
  const num = i + 1;
  const number = i === 3 ? "4A" : String(num);
  const family = f.name;
  return [
    { key: "vault-" + num, name: "The Vault " + number + " - " + family,
      label: "The Vault " + number + " · " + family + (i === 3 ? "" : ", " + f.beats.toLocaleString("en-US") + " more beats") + " (" + f.vaultMb + " MB)" },
    ...(i === 3 ? [{ key: "vault-4b", name: "The Vault 4B - Club and Rave", label: "The Vault 4B · Club and Rave (186 MB)" }] : []),
  ];
});

const previews = FAMILIES.map((f, i) => ({
  key: "previews-" + (i + 1),
  name: "MP3 Previews " + (i + 1) + " - " + f.name,
  label: "MP3 Previews " + (i + 1) + "/5 · " + f.name + " (" + f.previewsMb + " MB)",
}));

// Keep the existing vault-4 link for 4A. The same list drives fulfillment and the USB builder.
const downloads = [...parts, ...previews];
export const PACK_PARTS = downloads.map((item) => item.key);
export const PART_FILES: Record<string, string> = Object.fromEntries(
  downloads.map(({ key, name }) => [key, BIBLE_RELEASE + "/MIDI DRUMS BIBLE - " + name + ".zip"]),
);
export const PART_NAMES: Record<string, string> = Object.fromEntries(downloads.map(({ key, label }) => [key, label]));
