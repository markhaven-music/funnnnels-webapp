-- MIDI DRUMS BIBLE (2026-11-29, applied as migration midi_drums_bible_funnel): its catalog and funnel_items rows,
-- and the Collector Box buyers' shipping addresses (first 10 only, lib/bibleBox.ts).
insert into public.catalog (slug, name, store, file, cover, status, position) values
  ('midi-drums-bible', 'MIDI DRUMS BIBLE', 'r2', 'midi-drums-bible/MIDI DRUMS BIBLE.zip', '/funnels/midi-drums-bible/box.svg', 'draft', 120),
  ('bible-collector-box', 'MIDI DRUMS BIBLE Collector Box (USB, shipped)', 'r2', 'midi-drums-bible/Collector Box (shipped, no download).txt', '/funnels/midi-drums-bible/box.svg', 'draft', 121)
on conflict (slug) do nothing;

insert into public.funnel_items (funnel, role, key, product, name, price_eur_cents, price_usd_cents, position) values
  ('midi-drums-bible', 'main', 'pack', 'midi-drums-bible',    'MIDI DRUMS BIBLE',             29700, 29700, 0),
  ('midi-drums-bible', 'bump', 'box',  'bible-collector-box', 'Collector Box (USB, shipped)',  5700,  5700, 0);

create table public.bible_boxes (
  order_id text primary key, email text, name text,
  ship_name text, line1 text, line2 text, city text, region text, postal text, country text, phone text,
  created_at timestamptz not null default now(), address_at timestamptz
);
alter table public.bible_boxes enable row level security;
