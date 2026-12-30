-- MIDI DRUMS BIBLE invitations (lib/bibleInvites.ts): the two GRIND buyers of Dec 28 whose orders were recorded before
-- the invitation code went live (deploy 2db9b92, Dec 28 17:45 UTC), so inviteBuyer never ran for them.
-- Same row inviteBuyer writes: launch bible-series-v1, the thank-you page, the order's sha256 as utm.purchase.
-- Their series starts when this runs (created_at = now(), as for the Dec 28 16:56 buyer whose row came at 21:17):
-- video 1 goes out 2 hours later, the sale opens on day 20. Waits for the owner's yes. Idempotent.
insert into public.launch_signups (email, launch, page, utm)
select lower(trim(o.email)), 'bible-series-v1', '/' || o.funnel || '/thank-you',
       jsonb_build_object('purchase', encode(sha256(convert_to(o.id, 'UTF8')), 'hex'))
from public.orders o
where o.status = 'succeeded' and o.offer is null and o.parent is null
  and o.funnel <> 'midi-drums-bible' and o.provider in ('stripe', 'paypal') and o.amount_cents > 0
  and o.created_at >= '2026-12-28 05:00:00+00' and o.created_at < '2026-12-28 17:45:00+00'
  and not exists (select 1 from public.orders b where b.funnel = 'midi-drums-bible' and b.status = 'succeeded' and lower(b.email) = lower(o.email))
on conflict (launch, email) do nothing;
