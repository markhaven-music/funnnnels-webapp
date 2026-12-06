-- Support agent (lib/supportAgent.ts): what it did with each email to
-- support@thegrind.studio, applied to Supabase wsynmzewejgzugljqpky as
-- migration "support_agent". One row per incoming email it handled (the last
-- one of the conversation when it ran), so it never answers the same email
-- twice. RLS on, no policies: service role only.
create table public.support_agent (
  id bigint generated always as identity primary key,
  customer text not null,
  -- support_messages.message_id of the last incoming email it looked at.
  answers text not null unique,
  -- replied: sent on its own; escalated: sent to the owner (and maybe a short
  -- holding reply to the customer); skipped: nothing to answer; failed.
  action text not null check (action in ('replied', 'escalated', 'skipped', 'failed', 'dry')),
  -- download, how_to_use, refund_save, refund, dispute, checkout, question, ...
  topic text,
  reply text,
  note text,
  model text,
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);
create index support_agent_customer_idx on public.support_agent (customer, created_at desc);
alter table public.support_agent enable row level security;

-- Every 5 minutes, like the mailbox copy (pg_cron, secret in Vault as in db/email-schedule.sql):
-- select cron.schedule('funnnnels-support-agent', '2-59/5 * * * *', $$
--   select net.http_get(url := 'https://funnnnels.com/api/cron/support-agent',
--     headers := jsonb_build_object('authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'funnnnels_cron_secret')),
--     timeout_milliseconds := 60000);
-- $$);
-- Undo: select cron.unschedule('funnnnels-support-agent');

-- 2026-12-06: the escalation email's Message-ID, so the owner's reply to it
-- (In-Reply-To) is tied to the customer (lib/supportAgent.ts handleOwnerReplies).
alter table public.support_agent add column if not exists note_message_id text;
create index if not exists support_agent_note_message_id on public.support_agent (note_message_id) where note_message_id is not null;
