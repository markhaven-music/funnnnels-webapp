-- After-purchase sales sequences (owner 2026-12-11: "dopo gli acquisti abbiamo sequenze
-- email che vendono ancora?" → "Sì, falle"). Until now a buyer got the receipt, the
-- backup link and (MIDI Drum Kit only) three how-to emails: nothing sold the next pack.
--
-- Five sequences, three emails each, one pack per sequence. A sequence has one exit tag,
-- so each sells one product and stops the moment the buyer owns it (owns-<product>,
-- lib/sales.ts); who already owns it never starts. They chain:
--   MIDI Drum Kit          → Jazz MIDI Pack        (buyer-midi-drum-kit, English, after the 3 how-to emails)
--   Jazz MIDI Pack         → MIDI Drum Kit         (owns-jazz-midi-pack: the Jazz funnel has no buyer-<slug> tag,
--                                                   and this also catches the pack bought as an upsell)
--   Drunk Swing Grooves    → Jazz MIDI Pack        (buyer-drunk-swing-grooves; replaces db/drunk-grooves-followup.sql,
--                                                   written 2026-11-08 in the old tone and never run)
--   Famous Beats Bundle    → MIDI Drum Kit         (buyer-famous-beats-bundle)
--   TOP HITS MIDI Bundle   → Famous Beats Bundle   (buyer-top-hits-midi-bundle, both TOP HITS funnels)
-- Starting is the contacts trigger's job (db/email.sql start_sequences): only buyers
-- from now on, nobody who bought before this ran.
--
-- Tone: ~/.claude/CLAUDE.md "Grind Studio emails: the tone" (one-word subject, very short,
-- 70 IQ words, "but", "you", no metaphors, no em dashes). Links: docs/email.md "Writing
-- them" (one link, its text one word, at the start or at about 3/5, no plug in a PS).
-- Claims: lib/supportProducts.ts FACTS and the broadcasts sent 2026-11-24 to 11-30.
-- The first delay counts from the purchase, the others from the email before. Run once.
begin;

-- ── MIDI Drum Kit → Jazz MIDI Pack ─────────────────────────────────
with s as (
  insert into public.sequences (name, trigger_tag, exit_tag, lang, active)
  values ('MIDI Drum Kit · sells the Jazz MIDI Pack', 'buyer-midi-drum-kit', 'owns-jazz-midi-pack', 'en', true)
  returning id
)
insert into public.sequence_steps (sequence_id, position, delay_hours, subject, body)
select s.id, v.position, v.delay_hours, v.subject, v.body from s, (values
  (0, 120, $s$Chords$s$, $b$I was thinking about you the other day.

Your drums bounce now but your chords are still three notes in a block.

An artist hears that in two seconds and he picks another beat.

Top producers know that good chords make a beat sound like a finished song.

I made 82 jazz, neo soul and lofi chord progressions as MIDI and you can [listen](https://m.thegrind.studio/jazz-midi-pack?utm_source=email&utm_medium=sequence&utm_campaign=after-drum-kit&utm_content=e1) to them here.

You drag one into your beat and it sounds like a piano player played it.

You don't need to know any theory.

Most producers will never learn this but you can have it today.

– Grind Studio$b$),
  (1, 72, $s$Keys$s$, $b$Scott Storch was a keyboard player before he was a famous producer.

He played the piano on Still D.R.E. for Dr. Dre.

After that he made hits for 50 Cent and Beyoncé.

He could play chords but most producers around him could not.

You don't have to play piano because I put 82 chord progressions in MIDI files [here](https://m.thegrind.studio/jazz-midi-pack?utm_source=email&utm_medium=sequence&utm_campaign=after-drum-kit&utm_content=e2).

You drag them into your beat and you put your own sound on them.

Every progression comes in every key.

A brokie will keep clicking three notes with his mouse but you can move faster.

– Grind Studio$b$),
  (2, 96, $s$27$s$, $b$[Get](https://m.thegrind.studio/jazz-midi-pack?utm_source=email&utm_medium=sequence&utm_campaign=after-drum-kit&utm_content=e3) the chords for your drums.

I will keep this short for you.

You have the drums but you don't have the chords yet.

The Jazz MIDI Pack costs €27 and you pay one time.

You get 82 chord progressions in 12 voicings and 8 rhythms, in every key.

That is 10,496 MIDI files.

You also get bass lines that fit the chords.

You have a 60-day guarantee.

An average producer reads this and stays with his three notes but you know better.

– Grind Studio$b$)
) as v(position, delay_hours, subject, body);

-- ── Jazz MIDI Pack → MIDI Drum Kit ─────────────────────────────────
with s as (
  insert into public.sequences (name, trigger_tag, exit_tag, lang, active)
  values ('Jazz MIDI Pack · sells the MIDI Drum Kit', 'owns-jazz-midi-pack', 'owns-midi-drum-kit', null, true)
  returning id
)
insert into public.sequence_steps (sequence_id, position, delay_hours, subject, body)
select s.id, v.position, v.delay_hours, v.subject, v.body from s, (values
  (0, 72, $s$Drums$s$, $b$I saw this again last week.

A producer played me a beat with beautiful chords but nobody in the room moved.

His drums were stiff and every hit was on the grid.

Chords give the feeling but drums make people move.

You have the chords now but you need drums that bounce.

I made 10,296 MIDI drum files for that and you can [see](https://m.thegrind.studio/en/midi-drum-kit?utm_source=email&utm_medium=sequence&utm_campaign=after-jazz&utm_content=e1) them here.

You drag one under your chords and people start to move.

Artists pay for beats that make them move.

– Grind Studio$b$),
  (1, 72, $s$Bounce$s$, $b$Most producers have no idea why their beats don't work.

They buy new sounds every week but the beat stays the same.

The problem is almost always where the drums hit.

Top producers fix the drums first and they move fast.

You can [get](https://m.thegrind.studio/en/midi-drum-kit?utm_source=email&utm_medium=sequence&utm_campaign=after-jazz&utm_content=e2) 10,296 MIDI drum files made to bounce.

You keep your own sounds but you change the pattern.

It works in any DAW.

You can do it tonight with the chords you already have.

– Grind Studio$b$),
  (2, 96, $s$Demo$s$, $b$[Get](https://m.thegrind.studio/en/midi-drum-kit?utm_source=email&utm_medium=sequence&utm_campaign=after-jazz&utm_content=e3) the drums for your chords.

I will keep this simple for you.

Your chords are good now but stiff drums still make your beat sound like a demo.

No artist pays for a demo.

The MIDI Drum Kit costs €27 and you pay one time.

You get 10,296 MIDI drum files, sorted by drum.

You use them with the sounds you already have.

You have a 60-day guarantee.

You already know if this is for you.

– Grind Studio$b$)
) as v(position, delay_hours, subject, body);

-- ── Drunk Swing Grooves → Jazz MIDI Pack ───────────────────────────
with s as (
  insert into public.sequences (name, trigger_tag, exit_tag, lang, active)
  values ('Drunk Swing Grooves · sells the Jazz MIDI Pack', 'buyer-drunk-swing-grooves', 'owns-jazz-midi-pack', null, true)
  returning id
)
insert into public.sequence_steps (sequence_id, position, delay_hours, subject, body)
select s.id, v.position, v.delay_hours, v.subject, v.body from s, (values
  (0, 48, $s$Dilla$s$, $b$J Dilla did not put his drums on the grid.

That is why his beats feel so good and you have that feel now.

But he also put jazz and soul records on top of his drums.

Your grooves swing but block chords on the grid make your beat stiff again.

I made 82 jazz, neo soul and lofi chord progressions as MIDI and you can [listen](https://m.thegrind.studio/jazz-midi-pack?utm_source=email&utm_medium=sequence&utm_campaign=after-drunk-swing&utm_content=e1) to them here.

The notes are placed the way a piano player plays them.

You drag one over your groove and you have a beat.

Most producers never get this sound but you already have half of it.

– Grind Studio$b$),
  (1, 72, $s$Half$s$, $b$You have half of the sound.

Your drums swing but your chords are still stiff.

An artist feels that something is wrong and he picks another beat.

You can [get](https://m.thegrind.studio/jazz-midi-pack?utm_source=email&utm_medium=sequence&utm_campaign=after-drunk-swing&utm_content=e2) the chords that go with your grooves.

The pack has loops for Lofi Hip Hop and Neo Soul.

Every progression comes in 12 voicings and in every key.

You don't need to know any theory.

The brokies spend a year on piano lessons but you can finish a beat tonight.

– Grind Studio$b$),
  (2, 96, $s$Last$s$, $b$[Get](https://m.thegrind.studio/jazz-midi-pack?utm_source=email&utm_medium=sequence&utm_campaign=after-drunk-swing&utm_content=e3) the chords for your grooves.

This is my last email about it.

Your grooves are good but a groove with no chords is only a drum loop.

No artist pays you for a drum loop.

The Jazz MIDI Pack costs €27 and you pay one time.

You get 82 chord progressions and 10,496 MIDI files.

You also get bass lines that fit the chords.

You have a 60-day guarantee.

You already know if this is for you.

– Grind Studio$b$)
) as v(position, delay_hours, subject, body);

-- ── Famous Beats Bundle → MIDI Drum Kit ────────────────────────────
with s as (
  insert into public.sequences (name, trigger_tag, exit_tag, lang, active)
  values ('Famous Beats Bundle · sells the MIDI Drum Kit', 'buyer-famous-beats-bundle', 'owns-midi-drum-kit', null, true)
  returning id
)
insert into public.sequence_steps (sequence_id, position, delay_hours, subject, body)
select s.id, v.position, v.delay_hours, v.subject, v.body from s, (values
  (0, 48, $s$Yours$s$, $b$You have the drums of 320 famous songs now.

You can learn a lot from them but they are the beats of other producers.

Top producers learn from the classics and then they make their own beats.

An artist wants a beat he never heard before.

I made 10,296 MIDI drum files for your own beats and you can [see](https://m.thegrind.studio/en/midi-drum-kit?utm_source=email&utm_medium=sequence&utm_campaign=after-famous-beats&utm_content=e1) them here.

They are sorted by drum and they are made to bounce.

You put your own sounds on them.

The brokies copy one famous beat forever but you can make the next one.

– Grind Studio$b$),
  (1, 72, $s$Bounce$s$, $b$I was thinking about this the other day.

A lot of beats sound good but people don't move to them.

The problem is almost always the drums.

When people don't move, artists don't buy your beat.

You can [get](https://m.thegrind.studio/en/midi-drum-kit?utm_source=email&utm_medium=sequence&utm_campaign=after-famous-beats&utm_content=e2) 10,296 MIDI drum files made to bounce.

You learned from the famous beats but now you need your own.

It works in any DAW with the sounds you already have.

Top producers move fast and you can too.

– Grind Studio$b$),
  (2, 96, $s$27$s$, $b$[Get](https://m.thegrind.studio/en/midi-drum-kit?utm_source=email&utm_medium=sequence&utm_campaign=after-famous-beats&utm_content=e3) the drums for your own beats.

I will keep this simple for you.

The MIDI Drum Kit costs €27 and you pay one time.

You get 10,296 MIDI drum files, sorted by drum.

You use them with the sounds you already have.

You have a 60-day guarantee.

An average producer reads this email and does nothing again.

You already know if this is for you.

– Grind Studio$b$)
) as v(position, delay_hours, subject, body);

-- ── TOP HITS MIDI Bundle → Famous Beats Bundle ─────────────────────
with s as (
  insert into public.sequences (name, trigger_tag, exit_tag, lang, active)
  values ('TOP HITS · sells the Famous Beats Bundle', 'buyer-top-hits-midi-bundle', 'owns-famous-beats', null, true)
  returning id
)
insert into public.sequence_steps (sequence_id, position, delay_hours, subject, body)
select s.id, v.position, v.delay_hours, v.subject, v.body from s, (values
  (0, 96, $s$Classics$s$, $b$You have the chords of 1,000 hit songs now.

But a hit is chords and drums and you only have the chords.

I was wondering the other day how the top producers learned drums.

They all learned from the famous beats before them.

I wrote down the drums of 320 famous songs as MIDI and you can [hear](https://m.thegrind.studio/famous-beats-bundle?utm_source=email&utm_medium=sequence&utm_campaign=after-top-hits&utm_content=e1) them here.

You put the chords of a hit on the drums of a hit and you hear why it worked.

Then you change it and you build something new.

Brokies call it copying but you can call it learning.

– Grind Studio$b$),
  (1, 96, $s$76$s$, $b$I counted them for you.

There are 76 artists and 320 famous songs.

We wrote down the drums of every song by hand and by ear.

Top producers know these beats but most producers only know the chords.

You can [get](https://m.thegrind.studio/famous-beats-bundle?utm_source=email&utm_medium=sequence&utm_campaign=after-top-hits&utm_content=e2) all 320 as MIDI files.

The file name tells you the artist, the song and the BPM.

You pick one and you put your own sounds on it.

You already have the chords of the hits but now you can have the drums too.

– Grind Studio$b$),
  (2, 96, $s$Both$s$, $b$[Get](https://m.thegrind.studio/famous-beats-bundle?utm_source=email&utm_medium=sequence&utm_campaign=after-top-hits&utm_content=e3) the drums of the hits.

This is my last email about it.

You have the chords but good chords on stiff drums still sound like a demo.

No artist pays for a demo.

The Famous Beats Bundle costs €27 and you pay one time.

You get the drums of 320 famous songs as MIDI.

You can use them in your music.

You have a 60-day guarantee.

You need both and you already know it.

– Grind Studio$b$)
) as v(position, delay_hours, subject, body);

commit;
