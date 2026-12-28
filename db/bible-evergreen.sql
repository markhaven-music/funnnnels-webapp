-- MIDI DRUMS BIBLE evergreen launch (owner 2026-12-28: "voglio che questo lancio diventi evergreen... ogni persona
-- vede il suo lancio"): one row per person, their own clock (lib/bibleEvergreen.ts, app/(funnels)/midi-drums-bible/
-- evergreen.ts). Sent by lib/outbox.ts; the checkout reads it (lib/bibleGate.ts). Run once, before switching
-- BIBLE_EVERGREEN on.

create table if not exists public.bible_evergreen (
  email text primary key,
  joined_at timestamptz not null,   -- the contact's created_at: their launch counts from here
  day0 timestamptz not null,        -- video 1, 11 AM New York
  opens_at timestamptz not null,    -- the pack opens for them, 12 PM New York on day 7
  closes_at timestamptz not null,   -- their deadline, midnight New York at the end of day 13
  next_step integer not null default 0,
  next_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'bought', 'done', 'left')),
  created_at timestamptz not null default now()
);
create index if not exists bible_evergreen_due_idx on public.bible_evergreen (next_at) where status = 'active';
alter table public.bible_evergreen enable row level security; -- service role only

-- Who joins it: contacts who joined the list from p_since on (the go-live), still subscribed, who don't own the
-- pack and aren't in it yet. Everyone on the list before p_since had the December launch and is never added.
create or replace function public.bible_evergreen_candidates(p_since timestamptz, lim integer)
returns table (email text, created_at timestamptz)
language sql stable
set search_path = ''
as $$
  select c.email, c.created_at
  from public.contacts c
  where c.created_at >= p_since
    and c.status = 'subscribed'
    and not (coalesce(c.tags, '[]'::jsonb) ?| array['buyer-midi-drums-bible', 'owns-midi-drums-bible'])
    and not exists (select 1 from public.bible_evergreen e where e.email = c.email)
    and not exists (
      select 1 from public.orders o
      where o.funnel = 'midi-drums-bible' and o.status = 'succeeded' and lower(o.email) = lower(c.email)
    )
  order by c.created_at
  limit lim
$$;
revoke execute on function public.bible_evergreen_candidates(timestamptz, integer) from public, anon, authenticated;
