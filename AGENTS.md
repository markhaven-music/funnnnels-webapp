<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Production is main

Only `main` on GitHub goes live. To ship: `git fetch`, merge `origin/main` into your branch, typecheck, `git push origin HEAD:main`; Vercel deploys it by itself in about two minutes. Never run `vercel --prod`, whatever an older note or memory says: on 2026-12-24 the BIBLE's countdown and two bonuses went live that way without reaching `main`, and the next day's deploy from `main` took them off the site while the emails promised them.

- The Vercel project's Build Command stops any production build that isn't `main` from GitHub ("BLOCKED"). Merge and push; don't work around it or change the setting.
- After every production deploy [tools/live-check.mjs](tools/live-check.mjs) opens the public pages and looks for what must be there (GitHub Action "Live check", also hourly). A failure emails the owner. **When you add something a page must never lose, or take something off on purpose, update its line there in the same commit.**

# Funnel pages are fast

Any page a buyer sees (landing, order, upsell, thank-you) follows [docs/page-speed.md](docs/page-speed.md): 90+ on Google PageSpeed mobile, checked on pagespeed.web.dev after the deploy.

<!-- BEGIN AWS Agent Toolkit rules -->
# Fonts are files in the repo

Never import `next/font/google`. It asks Google for a stylesheet during every build, and about one answer in ten names the font files in a way that breaks Turbopack ("next/font/google queries have exactly one entry": ten failed production builds from 2026-12-09 to 12-15, each passing on a redeploy). The fonts are in `app/_fonts`: the woff2 files and one stylesheet per font, whose `.variable` class sets the font's CSS variable. To add a font or a weight, add a line to `FONTS` in [tools/fonts.mjs](tools/fonts.mjs), run `node tools/fonts.mjs` and import the stylesheet it writes; never edit `app/_fonts` by hand.

# The dashboard has design rules

funnnnels' own screens follow [docs/design.md](docs/design.md): card borders the colour of the card, nearly square corners, real numbers only.

# AWS Guidance

- Where these AWS rules conflict with the project's own instructions, the
  project's instructions take precedence.
- Prefer the AWS MCP Server for AWS interactions — it provides sandboxed
  execution, observability, and audit logging. If unavailable, use the
  AWS CLI directly.
- Before starting a task, check whether a relevant AWS skill is available.
  Load the skill with `retrieve_skill` and prefer its guidance over
  general knowledge.
- When uncertain about specific AWS details (API parameters, permissions,
  limits, error codes), verify against documentation rather than guessing.
  State uncertainty explicitly if you cannot confirm.
- When creating infrastructure, prefer infrastructure-as-code (AWS CDK or
  CloudFormation) over direct CLI commands.
- When working with infrastructure, follow AWS Well-Architected Framework
  principles.
- Do not use em dashes in AWS resource names or descriptions. Use
  hyphens instead.

## Secret Safety

- MUST load the `aws-secrets-manager` skill first for any secret,
  credential, API key, token, or password task. MUST NOT call
  `secretsmanager get-secret-value` or `batch-get-secret-value`, and MUST
  NOT hit the Secrets Manager Agent daemon directly. MUST use
  `{{resolve:secretsmanager:secret-id:SecretString:json-key}}` with
  `asm-exec` so the secret resolves at runtime without entering context.
<!-- END AWS Agent Toolkit rules -->

# Emails have link rules

Any broadcast, sequence or launch email you write follows [docs/email.md](docs/email.md) "Writing them": one link per email, its text one word, and no product plugs in the PS (never TOP HITS).

# The support agent answers support@ on its own

`lib/supportAgent.ts` (route `/api/cron/support-agent`, table `support_agent`, db/support-agent.sql) replies to support@thegrind.studio by itself, with the buyer's real orders and links. Owner's rules (2026-12-06): it answers everything except refunds; a refund request gets one save attempt (fresh links, how-to), then goes to the owner (`SUPPORT_OWNER_EMAIL`) if they still want the money; disputes go to him at once. It never refunds, never promises one, never writes a link that isn't the buyer's. `SUPPORT_AGENT` = on | dry | off.

The owner answers an escalation by replying to its email (2026-12-06, "i meant to reply to the agent"): his reply reaches support@ under his own address, `handleOwnerReplies` finds the customer (In-Reply-To = `support_agent.note_message_id`, else the quoted "Customer: x" line, else the subject), writes his answer to them in their language and their thread, and confirms to him. His answer may promise what the agent never would (a refund, a price); only links from his answer or the buyer's orders go out. His address is never treated as a customer.

Product questions are the agent's, never the owner's (2026-12-10, after it escalated "will the MIDI DRUMS BIBLE be new MIDI files? I have the Famous Beats Bundle": "why is this agent stupid"). Every email and every owner reply carries "Our products" from `lib/supportProducts.ts`: `FACTS` (what each pack holds and how packs overlap, customer-safe lines from each funnel's BRIEF.md) plus `catalogText()` (every funnel's product, add-ons and upsells at the prices the checkout charges now, and the shop's live products). Their pages are allowed links. **A new product, a changed pack or a new bonus: update its block in `FACTS` in the same commit.** When the owner replies "you should know this", the agent answers from that data instead of asking him back.
