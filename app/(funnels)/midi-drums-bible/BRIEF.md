# MIDI DRUMS BIBLE: product brief

Every claim on the pages must be in this file. Rules: `.claude/skills/grind-funnel-page`. Launch model: Cymatics
("we're modeling it after them", owner 2026-11-29; playbook https://claude.ai/artifact/JtzmqQ1m3biANGeKvBz1N3).

## Decisions (the owner's words)
- 2026-11-22: "proviamo 297 come prezzo": €297 / $297, one time.
- 2026-11-22: name "MIDI DRUMS BIBLE" ("Ci sta"). Inside: GENESIS = the beats, ORACLE = finds the right beat for
  your song (by speed and feeling), MYSTERY = a hidden folder that opens at the end.
- 2026-11-22: "vorrei provare 1M": over one million MIDI files (the Vault).
- 2026-11-22: Collector Box, "57 €": a printed box with a USB stick, the whole pack plus secret hooks and secret MIDI
  drums only on the stick ("USB fisica piena di Hooks e MIDI Drums Segrete"). Shipped.
- 2026-11-29: "do less like 10": only the first 10 buyers can get the box (server-enforced, lib/bibleGate.ts).
- 2026-11-27: "on december 21 THE PACK COMES OUT", hype it to the max; never "I'll show you".
- The list gets in at 11 AM New York (16:00 UTC), everyone at 12 PM New York (17:00 UTC), Dec 21, 2026
  (app/free/bible/launch.ts). Launch week ends Dec 27 at midnight New York (Dec 28 05:00 UTC): the box ends then.
- 2026-12-08: bonuses, Cymatics' numbered stack. The first list (Famous Beats, Drunk Swing Grooves, EXPLORER,
  Drum Loops, Chord Progressions Bible) came out on 2026-12-10 ("wtf why did we put famous beats bundle as first
  bonus"): Drum Kit and Famous Beats buyers own them. Now ("Bonus nuovi, solo per la Bible", "model it after
  cymatics bonuses too"): #1 EXODUS, 210 hip-hop beats in 21 styles (8,167 MIDI files); #2 REVELATION, 270 club,
  latin and afro beats in 27 styles (10,360 MIDI files); both beats 681-690 of each style from the Bible's engine,
  in no other pack, 0 duplicates against the 680 earlier beats of their style; #3 ORACLE (the plugin). Launch
  week only. Free samplers of 6 full songs each in the emails (app/free/packs.ts). No value tags (no own price).
- 2026-12-08: ORACLE is a plugin (VST3/AU Mac, VST3 Windows), repo markhaven-music/oracle-plugin, AGPL.
- Guarantee: 60-day quality guarantee, never "money back" (memory never-money-back).
- No reviews on the page: none exist for this product, none invented.

## The product (~/Desktop/MIDI Drum Kit 2 Tools, mdk2.py)
- 48 drum styles: Trap, Drill, Rage and Plugg, Jersey Club, Detroit, West Coast, Boom Bap, RnB Trapsoul, UK Garage,
  Reggaeton, Afrobeats, Lo-Fi, Hyperpop, New Orleans Bounce, Miami Bass and Electro, Dancehall, Moombahton, Dembow,
  Atlanta Trap, Dark Trap, Melodic Trap, Psychedelic Trap, Pain Trap, Memphis Trap, Florida Trap, Slow Bounce, House,
  Deep House, Tech House, Afro House, Amapiano, Disco and Nu Disco, Gqom, Techno, Trance, Drum and Bass, Jungle and
  Breaks, Dubstep, EDM Trap, Future Bass, Footwork and Juke, Baile Funk, Synthwave, Funk, Rock and Pop Punk, Neo Soul,
  Reggae, Phonk.
- Every beat comes as a full song, part by part, in MIDI: Intro, Verse, Hook, Bridge, Outro, plus Intro Long,
  Pre-Hook, Hook (lift after 4 / after 8), Switch-Up, Breakdown, Outro Long. A full-song file (e.g. 72 bars for
  Trap beat 1: I V V H V V H B H O) and every part on its own, drum-rack and GM versions.
- Trap beat 1 hook, bar 1 (shown on the page): kick 1 and 13, snare + clap 9, closed hats every 8th, open hats 5 and
  13, 808 1 and 13 (16 steps).
- Any DAW (MIDI). Royalty-free.

## Still to make true before Dec 21
- The bonuses end with the launch week: take them out of funnel.ts `includes` after Dec 28 05:00 UTC.
- "Over one million MIDI files": the Vault must be rebuilt after the genre fixes (memory mdk2-launch-dec21), then counted.
- ORACLE (the beat finder) must exist.
- The zip must be in R2 at `midi-drums-bible/MIDI DRUMS BIBLE.zip` (funnel.ts files.pack).
- The Collector Box must be producible (maker, shipping cost) before the first one sells.
- The price after the launch week is not decided: the page keeps €297.
