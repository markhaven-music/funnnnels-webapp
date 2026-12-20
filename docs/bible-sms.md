# MIDI DRUMS BIBLE launch texts

Email remains the access channel. The list closes on December 21 at 16:00 UTC. An existing member can use the same address and number to request texts separately. The unchecked box writes a second consent record under the versioned SMS list. The original signup stays intact. Only the exact optional disclosure is eligible.

The existing authenticated email cron also checks the two SMS windows. Default is off. In previews the SMS job only counts candidates. It never uses the simulated checkout clock. December 21 runs from 16:00 to 17:00 UTC. December 27 runs from 17:00 to 21:00 UTC. Expired windows never replay.

## Before live use

- Verify the Twilio Messaging Service, sender approval for the intended destinations and promotional traffic, geographic permissions, cost and approved sending hours. Use a two-way sender with STOP and HELP handling. Configure the service to forward inbound form POSTs to https://funnnnels.com/api/sms/inbound with its normal Twilio signature. Verify a STOP on an authorized test line before the campaign. No automated test in this repository contacts Twilio.
- Set the production secrets privately in Vercel. Use the same account for TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_MESSAGING_SERVICE_SID. Set SMS_LEDGER_SECRET to a separate random secret. Keep it stable through the launch so stops and claims remain readable.
- Set SMS_COUNTRIES to a comma-separated list of approved ISO country codes and SMS_MAX_RECIPIENTS to the approved number of recipients per window. Both default to zero destinations. Set SMS_LAUNCH to dry for counts. Set it to on only after authorization to send and verification of the signed webhook. Redeploy after each settings change. To stop, set SMS_LAUNCH to off and redeploy.
- Private Supabase Storage bucket bible-launch-sms contains only hashed names and timestamps with statuses. Create as private, JSON only, 8192 bytes maximum per object. Never clear the bucket during the campaign. A non-overwriting claim prevents a second submission after an ambiguous response. Check actual delivery and failures in Twilio's message logs. STOP stays effective for this launch even if the carrier later accepts START.
- Run the offline regression tests with npx tsx --test tools/bible-sms.test.mjs. The test transport replaces all network access.
