-- MIDI DRUMS BIBLE without the Collector Box: the launch emails that still sell it (read 2026-12-18). Not run:
-- for the owner's yes, together with the commit that sets funnel.boxCap to 0. The Dec 19 email goes first, at 15:00 UTC.

-- Dec 19 15:00 UTC, "here's the reality about Monday bro": about the list hour instead of the boxes.
update broadcasts set updated_at=now(), body=$b$Here is the reality about Monday.

The list gets in at 11 AM New York.

Everyone else waits until 12.

So the list gets the pack and the 4 launch bonuses 1 hour before everyone else.

{bible_list} producers are on the list.

[Get](https://m.thegrind.studio/free/bible/notify?utm_source=email&utm_medium=broadcast&utm_campaign=bible-reality) on the list.

– Grind Studio

PS. Tomorrow I send you everything you need to know for Monday.$b$ where id='614a8aef-0268-4184-a4cc-c8689ca384cd';

-- Dec 20 15:00 UTC, the tips: no box question, the bonuses' end alone.
update broadcasts set updated_at=now(), body=replace(replace(body,
  E'**The box?** €57 on top. A USB stick in a box with secret hooks and secret MIDI drums. Only 10 exist.\n\n', ''),
  'The 4 bonuses and the box end on December 27', 'The 4 bonuses end on December 27')
where id='471b524e-36f5-4c19-bb93-ee3efb6d1b62';

-- Dec 21 16:00 UTC, early access: no boxes line.
update broadcasts set updated_at=now(), body=replace(body, 'There are only 10 Collector Boxes. Go now.', 'Go now.')
where id='b9333927-4969-4ba2-933b-47f7edde8644';

-- Dec 26 16:00 UTC, "the last boxes": not sent (back to draft).
update broadcasts set status='draft', updated_at=now() where id='6f8e4d56-4c09-4ad0-bca5-9aa7f5c100c8' and status='scheduled';

-- Dec 27 16:00 UTC, "I have some bad news…": the bonuses alone.
update broadcasts set updated_at=now(), body=replace(body, 'and the 4 bonuses and the Collector Box are gone.', 'and the 4 bonuses are gone.')
where id='1149ed9b-a9a2-45fa-bb41-8ef86a363d20';
