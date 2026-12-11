-- Fewer Vercel requests (2026-12-11): the email job every 2 minutes instead of
-- every minute. Each run is a billed Vercel request: 43,200 a month at 1 minute,
-- 21,600 at 2. Receipts and sequence emails then leave up to a minute later.
-- NOT applied yet: waits for the owner's yes, together with the other cuts.
select cron.alter_job(jobid, schedule := '*/2 * * * *') from cron.job where jobname = 'funnnnels-email';
-- Undo: select cron.alter_job(jobid, schedule := '* * * * *') from cron.job where jobname = 'funnnnels-email';
