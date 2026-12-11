// ORACLE's feelings and which styles of the pack fit each one (README.md says why).
// A style lists its feelings strongest first: the first counts 3, the second 2, the third 1.
// The style names are the pack's folder names (beats.json, built by tools/oracle_index.py).

export const FEELINGS = [
  { id: "sad", label: "Sad", hint: "pain, heartbreak" },
  { id: "dark", label: "Dark", hint: "cold, scary, night" },
  { id: "hard", label: "Hard", hint: "heavy drums that hit" },
  { id: "aggressive", label: "Aggressive", hint: "loud, fast, angry" },
  { id: "chill", label: "Chill", hint: "slow, calm, easy" },
  { id: "dreamy", label: "Dreamy", hint: "floating, spacey" },
  { id: "love", label: "Love", hint: "smooth, for a love song" },
  { id: "summer", label: "Summer", hint: "happy, sunny" },
  { id: "club", label: "Club", hint: "made to dance" },
  { id: "bouncy", label: "Bouncy", hint: "makes your head move" },
] as const;

export type Feeling = (typeof FEELINGS)[number]["id"];

export const STYLE_FEELINGS: Record<string, readonly Feeling[]> = {
  // Hip-hop and trap
  Trap: ["hard", "dark", "bouncy"],
  "Atlanta Trap": ["bouncy", "hard", "club"],
  "Dark Trap": ["dark", "hard", "aggressive"],
  "Melodic Trap": ["dreamy", "sad", "love"],
  "Psychedelic Trap": ["dreamy", "dark", "chill"],
  "Pain Trap": ["sad", "dark", "hard"],
  "Memphis Trap": ["dark", "aggressive", "hard"],
  "Florida Trap": ["bouncy", "aggressive", "hard"],
  "Slow Bounce": ["bouncy", "chill", "love"],
  Drill: ["dark", "aggressive", "hard"],
  "Rage and Plugg": ["aggressive", "hard", "dreamy"],
  Hyperpop: ["aggressive", "club", "dreamy"],
  Detroit: ["hard", "bouncy", "aggressive"],
  "West Coast": ["bouncy", "club", "summer"],
  Phonk: ["dark", "aggressive", "hard"],
  "Boom Bap": ["hard", "chill", "dark"],
  "Lo-Fi": ["chill", "sad", "dreamy"],
  "RnB Trapsoul": ["love", "sad", "chill"],
  "New Orleans Bounce": ["bouncy", "club", "summer"],
  "Miami Bass and Electro": ["club", "bouncy", "summer"],
  "Jersey Club": ["club", "bouncy", "summer"],
  // Latin, Caribbean and Afro
  Reggaeton: ["summer", "club", "love"],
  Dembow: ["club", "bouncy", "summer"],
  Moombahton: ["summer", "club", "bouncy"],
  Dancehall: ["summer", "bouncy", "club"],
  Reggae: ["chill", "summer", "love"],
  "Baile Funk": ["club", "bouncy", "aggressive"],
  Afrobeats: ["summer", "love", "bouncy"],
  Amapiano: ["club", "summer", "chill"],
  Gqom: ["dark", "club", "hard"],
  // Club and rave
  House: ["club", "summer", "bouncy"],
  "Deep House": ["chill", "club", "dreamy"],
  "Tech House": ["club", "bouncy", "dark"],
  "Afro House": ["club", "summer", "dreamy"],
  "Disco and Nu Disco": ["summer", "club", "love"],
  Techno: ["dark", "club", "hard"],
  Trance: ["dreamy", "club", "summer"],
  "UK Garage": ["club", "bouncy", "love"],
  "Footwork and Juke": ["club", "aggressive", "bouncy"],
  "Drum and Bass": ["aggressive", "club", "dark"],
  "Jungle and Breaks": ["aggressive", "dark", "club"],
  Dubstep: ["hard", "dark", "aggressive"],
  "EDM Trap": ["hard", "club", "aggressive"],
  "Future Bass": ["dreamy", "summer", "love"],
  // Band
  Synthwave: ["dreamy", "dark", "chill"],
  Funk: ["bouncy", "summer", "club"],
  "Neo Soul": ["love", "chill", "dreamy"],
  "Rock and Pop Punk": ["aggressive", "hard", "sad"],
};

/** How well a style fits a feeling: 3 (its first feeling), 2, 1, or 0 (not this one). */
export const fit = (style: string, feeling: Feeling) => {
  const i = (STYLE_FEELINGS[style] ?? []).indexOf(feeling);
  return i < 0 ? 0 : 3 - i;
};
