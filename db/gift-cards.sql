-- Gift cards (owner 2026-12-15, "€25 sullo shop", "la gift card è un bonus"): a launch-week buyer of the MIDI DRUMS BIBLE gets a card worth 25
-- to spend in the shop (lib/gift.ts). NOT APPLIED YET: apply to Supabase wsynmzewejgzugljqpky as migration
-- "gift_cards" BEFORE the code that reads it is deployed (without it no card is issued and a code typed in
-- the cart answers "We couldn't check your gift card"; orders without a code are not touched either way).
-- RLS on, no policies: only the server (service role) reads or writes. Money is in cents.

-- One card per MIDI DRUMS BIBLE order (source_order: its Stripe PaymentIntent or PayPal order id). The code is
-- BIBLE-XXXX-XXXX, upper case, in an alphabet without 0 O 1 I L. The amount is face value in the buyer's
-- currency: €25, $25, £25, CHF 25 all take 2500 off, as shop prices do (lib/geo.ts priceIn).
-- voided_at: set by hand (a refunded order); a voided card answers "That code is not a gift card."
create table public.gift_cards (
  code text primary key check (code = upper(code) and length(code) between 8 and 40),
  email text check (email = lower(email)),
  source_order text not null unique,
  amount_cents integer not null default 2500 check (amount_cents > 0),
  created_at timestamptz not null default now(),
  voided_at timestamptz
);
create index gift_cards_email_idx on public.gift_cards (email);
alter table public.gift_cards enable row level security;

-- What a card was spent on: one row per order (the Stripe PaymentIntent id, the PayPal order id, or gf_… for
-- an order the card paid in full).
--   held     = a payment was started with it and is not paid yet;
--   used     = the order is paid (or free): the cents are gone from the card;
--   released = that payment was given up (its PaymentIntent cancelled, its PayPal order never captured): the
--              cents are back on the card, and the PayPal return refuses to capture such an order.
-- Balance = amount_cents minus the cents of its 'held' and 'used' rows.
create table public.gift_uses (
  order_id text primary key,
  code text not null references public.gift_cards (code),
  cents integer not null check (cents > 0),
  status text not null check (status in ('held', 'used', 'released')),
  created_at timestamptz not null default now()
);
create index gift_uses_code_idx on public.gift_uses (code);
alter table public.gift_uses enable row level security;

-- Take p_cents from a card for an order, as 'held' (a payment is starting) or 'used' (a free order), only if
-- the card still has them. The card's row is locked first, so two checkouts with the same code at the same
-- moment wait for each other and the second sees what the first took: a balance is never spent twice.
-- Returns the cents left on the card after it, or -1 when the card is unknown, voided or can't cover it (the
-- order then gets a 'released' row, so it is known as a gift order that has no hold).
-- The same order asking again for the same cents gets the same answer (a retry), never a second row.
create function public.gift_use(p_order text, p_code text, p_cents integer, p_status text)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_amount integer;
  v_taken integer;
  v_old record;
begin
  if p_order is null or p_order = '' or p_cents is null or p_cents <= 0 or p_status not in ('held', 'used') then
    return -1;
  end if;
  select amount_cents into v_amount from public.gift_cards where code = p_code and voided_at is null for update;
  if not found then
    return -1;
  end if;
  select coalesce(sum(cents), 0)::integer into v_taken
    from public.gift_uses
    where code = p_code and status in ('held', 'used') and order_id <> p_order;
  select code, cents, status into v_old from public.gift_uses where order_id = p_order;
  if found then
    if v_old.code = p_code and v_old.cents = p_cents and v_old.status in ('held', 'used') then
      return v_amount - v_taken - p_cents;
    end if;
    return -1;
  end if;
  if v_taken + p_cents > v_amount then
    insert into public.gift_uses (order_id, code, cents, status) values (p_order, p_code, p_cents, 'released');
    return -1;
  end if;
  insert into public.gift_uses (order_id, code, cents, status) values (p_order, p_code, p_cents, p_status);
  return v_amount - v_taken - p_cents;
end;
$$;
revoke all on function public.gift_use(text, text, integer, text) from public, anon, authenticated;
grant execute on function public.gift_use(text, text, integer, text) to service_role;

-- An order a gift card paid in full is recorded in `orders` like every sale, with provider 'gift', amount 0 and
-- an id gf_… (app/api/checkout/shop/gift). db/orders.sql only allows 'stripe' and 'paypal'.
-- CHECK BEFORE APPLYING: the constraint's name on the live table (the default for that column check is
-- orders_provider_check):
--   select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.orders'::regclass and contype = 'c';
alter table public.orders drop constraint if exists orders_provider_check;
alter table public.orders add constraint orders_provider_check check (provider in ('stripe', 'paypal', 'gift'));
