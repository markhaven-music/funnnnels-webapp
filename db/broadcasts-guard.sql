-- Broadcast guard (2026-12-14). NOT APPLIED YET: waits for the owner's yes.
--
-- Why: on 2026-12-14 at 14:30:38 and 14:30:43 UTC two scheduled MIDI DRUMS
-- BIBLE launch emails (EXODUS, due 15:00 that day, and REVELATION, due
-- Dec 17) were set back to 'draft' by raw SQL run as the database role
-- "postgres" (pg_stat_statements: "update broadcasts set status=$1,
-- updated_at=now() where subject=$2 and status=$3 returning subject, status,
-- send_at", first seen 14:30:38.457, 2 calls). Not the dashboard (it goes
-- through the REST API as service_role and no PATCH on broadcasts was logged),
-- not a cron or a trigger. Raw SQL leaves no trace of who ran it, and the
-- owner did not do it. The day before (2026-12-13 14:30:34 UTC) the same kind
-- of statement moved EXODUS from Dec 13 to Dec 14.
--
-- What this does:
-- 1. broadcasts_audit: every change to a broadcast's status, send_at, subject,
--    audience or exclude tag is written down with the old and new values, the
--    database role, the client's application_name and address, and the SQL
--    that did it. The next unexplained change has a name and a statement.
-- 2. A guard: a 'scheduled' email that goes out in the next 72 hours can't be
--    set back to draft, cancelled, moved or deleted by raw SQL (any role other
--    than service_role, which the dashboard and the cron use). Changing one on
--    purpose from SQL takes one line first in the same transaction:
--      set local funnnnels.allow_broadcast_change = 'on';
--    The dashboard (Broadcasts page) keeps working as before.

create table if not exists public.broadcasts_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  broadcast_id uuid not null,
  op text not null,
  old_status text,
  new_status text,
  old_send_at timestamptz,
  new_send_at timestamptz,
  old_subject text,
  new_subject text,
  db_role text not null default current_user,
  app_name text default current_setting('application_name', true),
  client_addr inet default inet_client_addr(),
  query text default left(current_query(), 2000)
);
create index if not exists broadcasts_audit_broadcast_idx on public.broadcasts_audit (broadcast_id, at desc);
alter table public.broadcasts_audit enable row level security;

create or replace function public.broadcasts_guard() returns trigger
language plpgsql set search_path = public as $$
-- Security invoker on purpose: current_user is the role that made the change.
declare
  r record := coalesce(old, new);
  allowed boolean := current_user = 'service_role'
    or coalesce(current_setting('funnnnels.allow_broadcast_change', true), '') = 'on';
  protected boolean := tg_op in ('UPDATE', 'DELETE')
    and old.status = 'scheduled'
    and old.send_at is not null
    and old.send_at <= now() + interval '72 hours';
  risky boolean;
begin
  if tg_op = 'UPDATE' then
    if new.status is not distinct from old.status
       and new.send_at is not distinct from old.send_at
       and new.subject is not distinct from old.subject
       and new.audience_tag is not distinct from old.audience_tag
       and new.exclude_tag is not distinct from old.exclude_tag then
      return new; -- body edits and send counters: not logged
    end if;
    -- The sender moving it to sending / sent is normal.
    risky := new.status in ('draft', 'cancelled') or new.send_at is distinct from old.send_at;
  else
    risky := tg_op = 'DELETE';
  end if;

  if protected and risky and not allowed then
    -- The warning lands in the Postgres logs, since the exception undoes any insert.
    raise warning 'broadcasts_guard blocked % of scheduled broadcast % ("%"), due %', tg_op, old.id, old.subject, old.send_at;
    raise exception 'This email is scheduled to go out within 72 hours. Change it in the Broadcasts page, or run: set local funnnnels.allow_broadcast_change = ''on'';';
  end if;

  insert into broadcasts_audit (broadcast_id, op, old_status, new_status, old_send_at, new_send_at, old_subject, new_subject)
  values (r.id, tg_op,
          case when tg_op <> 'INSERT' then old.status end, case when tg_op <> 'DELETE' then new.status end,
          case when tg_op <> 'INSERT' then old.send_at end, case when tg_op <> 'DELETE' then new.send_at end,
          case when tg_op <> 'INSERT' then old.subject end, case when tg_op <> 'DELETE' then new.subject end);
  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger if exists broadcasts_guard on public.broadcasts;
create trigger broadcasts_guard
  before insert or update or delete on public.broadcasts
  for each row execute function public.broadcasts_guard();
