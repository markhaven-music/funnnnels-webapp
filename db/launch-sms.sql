-- Launch texts (lib/launchSms.ts, lib/sms.ts), 2026-12-19. Service role only, like launch_signups.
-- launch_sms: one row per text per number, claimed before the send (unique), so nobody is texted twice.
create table if not exists public.launch_sms (
  id bigint generated always as identity primary key,
  launch text not null,
  step text not null,
  phone text not null,
  email text,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed', 'skipped')),
  provider_id text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (launch, step, phone)
);
alter table public.launch_sms enable row level security;

-- Numbers that replied STOP (Twilio's webhook, /api/sms/inbound). START takes the row away.
create table if not exists public.sms_optouts (
  phone text primary key,
  keyword text,
  created_at timestamptz not null default now()
);
alter table public.sms_optouts enable row level security;
