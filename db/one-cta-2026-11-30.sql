-- One small one-word link per email, no product plugs in the PS (owner
-- 2026-11-30: "smetti di pluggare top hits nei PS ... massimo 1 cta per email
-- molto piccolo in una sola parola"). Rule in docs/email.md "Writing them".
-- Run on 2026-12-02 after the owner's yes ("Cut to one link"); it only touched emails not sent yet.

-- Broadcasts still to go (the MIDI DRUMS BIBLE launch and the coaching draft):
-- drop the PS link of "1,000,000", the second "Get on the list" link of the
-- three video emails (the video page has the list button), then put every
-- link on its first word: "[Get the MIDI DRUMS BIBLE](u)" -> "[Get](u) the MIDI DRUMS BIBLE".
update public.broadcasts
set body = regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(body, '\n\nPS\. Missed video 1\? \[Watch it here\]\([^)]*\)\.', ''),
        ' \[Get on the list\]\(https://m\.thegrind\.studio/free/bible/notify\?[^)]*bible-video-[12]\)\.', ''),
      '\[Get on the list\]\(https://m\.thegrind\.studio/free/bible/notify\?[^)]*bible-video-3\)', 'Get on the list'),
    '\[(\S+) ([^\]]+)\]\((https?://[^)]+)\)', '[\1](\3) \2', 'g'),
    updated_at = now()
where status in ('draft', 'scheduled') and (send_at > now() or send_at is null);

-- The free packs' MIDI Drum Kit follow-up (the one sales sequence): same first-word link.
update public.sequence_steps
set body = regexp_replace(body, '\[(\S+) ([^\]]+)\]\((https?://[^)]+)\)', '[\1](\3) \2', 'g')
where id in ('4919a3fb-3e26-4800-ab6d-11ded5dcc852', '8c596711-a557-4b4c-8cb0-69ad419a6e1e',
             '812a16ca-34d9-473b-b7b8-3ff1969060e9', 'ed5e1b6b-7f52-41f0-a536-2f4950a3f831');
