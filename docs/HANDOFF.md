# ISEXY handoff (2026-10-23, trust area and ads merged, trust privacy follow-ups on wf/followups)

Branch `claude/zealous-brown-kv2hmx` (PR #2): wf/discover, wf/accounts,
wf/chat, wf/calls and wf/rewards are merged, the security + DB performance
pass added `0014_security_and_performance.sql`, **origin/main (production) is
merged in** (`docs/handoff/merge-main.md`), and since 2026-10-22 the **trust
area** (`wf/trust`: `0015_trust_and_moderation.sql`, staff tools, blocks and
reports, tickets; [Trust area](#trust-area-wftrust)) and the **ads**
(`wf/ads`: `0016_ads.sql`, TAKATAK ads then AdSense then a house banner for
free members, ad-free for paying members; [Ads (0016)](#ads-0016)) are merged
too. On 2026-10-23 `wf/followups` closed the trust area's last privacy holes in
**part K of 0015** (ticket staff notes, tickets under someone else's e-mail,
shadow bans readable by members; [Trust area](#trust-area-wftrust)) and added
an optional Google Search Console tag (`VITE_GOOGLE_SITE_VERIFICATION`,
`docs/DEPLOYMENT.md` › Google Search Console). Our migrations are **0013_app_completion**, **0014_security_and_performance**,
**0015_trust_and_moderation**, **0016_ads** (main's 0001-0012 are applied on
V1). **Nothing of this branch is deployed**: see
[Production state and deploy plan](#production-state-and-deploy-plan).
Details per area: the tables below, [docs/handoff/accounts.md](handoff/accounts.md),
[docs/handoff/chat.md](handoff/chat.md), [docs/handoff/calls.md](handoff/calls.md),
[docs/handoff/rewards.md](handoff/rewards.md), [docs/handoff/security.md](handoff/security.md),
integration notes [docs/handoff/integration-a.md](handoff/integration-a.md),
[docs/handoff/integration-b.md](handoff/integration-b.md),
[docs/handoff/merge-main.md](handoff/merge-main.md). Main's own records (French):
`docs/AGENT_HANDOFF.md`, `docs/PROJECT_STATUS.md`, `docs/TASK_QUEUE.md`,
`docs/DECISIONS.md` (permanent decisions: they apply to this branch too).

Contents: [Production state and deploy plan](#production-state-and-deploy-plan) ·
[Done](#done) · [Trust area](#trust-area-wftrust) · [Left](#left-ordered-by-member-impact) ·
[Needs the owner](#needs-the-owner) · [How to run](#how-to-run-the-checks) ·
[Security and DB performance (0014)](#security-and-db-performance-0014) ·
[Ads (0016)](#ads-0016)

## Production state and deploy plan

**Production = main** (baseline; everything below is checked against it):

- Coolify serves `main` at `https://isexy.ca` (GitHub App auto-deploy, PR #3;
  live check 2026-10-22), Render (`https://isexy.onrender.com`) is the
  fallback. origin/main head: `d7f3449` (2026-10-22).
- TAKATAK V1 (`pcjfahhlozsseqqevimi`), schema `isexy`: migrations
  **0001-0012 applied with checksums** (0004 normalize_gender search_path,
  0005 FK indexes, 0006 adult profiles, 0007 allowance resets, 0008
  privileged RPCs, 0009/0010 support tickets, 0011/0012 atomic Stripe
  credits/boosts). Never edit those files (their sha256 in this branch equal
  the recorded checksums).
- Edge functions deployed from main: 25 of 27 `isexy-*` (webhook v6,
  one-time payment v3, gate v2, checkouts/portal/check-subscription v2,
  ticket confirmation v2, reset-allowances v3 with verify_jwt=true, IAP 501
  v2). `isexy-seed-profiles` and `isexy-subscription-resets` are
  **quarantined** (never deployed; CI skips them): keep it that way.

**What this branch adds on top** (none of it deployed): the Done tables below
(Discover, Accounts, Chat, Calls + Phone Line + Twilio, Rewards/payments
economy) in `0013_app_completion.sql`, the security + DB performance pass in
`0014_security_and_performance.sql`, the trust area in
`0015_trust_and_moderation.sql`, the ads in `0016_ads.sql`, and the functions
listed in step 2. Main's live fixes are all kept (merge-main.md §2, §3):
identity of Stripe payers from server metadata only, paid-only fulfilment,
503 for in-flight duplicates, ISEXY_APP_URL return URLs, safe checkout
metadata, fail-closed gate (server and client), POST + strong secret for the
scheduler, ticket confirmation owner/staff only, IAP 501, adult-only
profiles, ticket staff fields, service-only maintenance RPCs.

**origin/main moved** after 092107f to `d7f3449` (PRs #4, #7, #8: HTTP/3
proxy fix, CI smoke test of isexy.ca, release docs; no function, no
migration). Merging it into this branch conflicts only in `WORKLOG.md`
(checked with `git merge-tree`): do it before merging PR #2.

**Update 2026-12-31** (read-only check of V1): `0001`-`0016` are applied;
`0017_verification_notification_claims.sql`,
`0018_discovery_and_privacy_settings.sql` and
`0019_chat_media_and_server_checks.sql` are pending, so the dry run must list
exactly these three ("Dry run OK: 3 migration(s)"). 0019 adds chat photos and
voice messages, and makes the server refuse messages in a chat that is neither
Premium nor unlocked; the client works before and after it. 0018 is additive and works
with the client already live; the new client also works before it (read ticks
stay on, distance and Go Global are saved but not applied). The plan below is
the history of the 0013-0016 release.

**Deploy plan** (main session / owner, in this order; nothing here was run
against V1). Steps 1-3 belong together: once 0013/0014 are applied, the
client still served from main loses the writes they close (step 3).

0. **Owner first** (see [Needs the owner](#needs-the-owner)): GitHub Actions
   secrets `ISEXY_DB_URL` (V1 session pooler, port 5432) and
   `SUPABASE_ACCESS_TOKEN`, so CI can run steps 1-2 on the push to `main`
   (otherwise run them by hand as below); Resend: verify the sending domain
   of `ISEXY_RESEND_FROM` (default `notifications@isexy.ca`) before the two
   ticket functions go out.
1. **Migrations.** `ISEXY_DB_URL=<V1 session pooler> scripts/isexy/migrate.sh`
   (dry run): it must list **exactly** `0013_app_completion.sql`,
   `0014_security_and_performance.sql`, `0015_trust_and_moderation.sql`,
   `0016_ads.sql`, end with "isexy guard: V1 objects unchanged" and "Dry run
   OK: 4 migration(s)". Anything else (a checksum error, other pending
   files, a "C2: ... fingerprint" error) = stop and investigate. Then
   `scripts/isexy/migrate.sh --apply` (one transaction per file), then
   `scripts/isexy/migrate.sh` → "up to date". Checks:
   `isexy.schema_migrations` has 16 rows;
   `has_function_privilege('anon'|'authenticated', 'isexy.fulfill_stripe_payment(text,uuid,text,integer,text,jsonb)', 'EXECUTE')`
   false, `service_role` true; `has_function_privilege('anon', 'isexy.get_my_ad_status()', 'EXECUTE')`
   false, `authenticated` true; `has_column_privilege('authenticated', 'isexy.profiles', 'shadow_banned', 'SELECT')`
   and `has_column_privilege('authenticated', 'isexy.support_tickets', 'admin_notes', 'SELECT')`
   false (0015 K; K raises and the file rolls back if a grant made by
   another role keeps them readable); the live webhook v6 keeps working in the gap
   (its two RPCs keep their signatures; merge-main.md §3). Rehearsed
   locally on 2026-10-22: production simulation (v1-mock + 0001-0012, then
   these 4 pending) and from scratch, with every SQL test CI runs.
2. **Functions** (after step 1: they need 0013-0015's SQL).
   `supabase functions deploy <name> --project-ref pcjfahhlozsseqqevimi`
   one by one, `verify_jwt` as in `supabase/config.toml` (no `config.toml`
   change vs main). These 23 differ from origin/main (`index.ts` or a
   `_shared/` file they import, compared transitively):

   | Function | verify_jwt | What differs from main |
   |---|---|---|
   | `isexy-stripe-webhook` | false | atomic SQL fulfilment + main's identity/503 rules (merge-main.md §2); `_shared/payments.ts`, `_shared/subscription-entitlement.ts` |
   | `isexy-create-checkout` | false | gate, wallet plan, coupon path, ISEXY_APP_URL |
   | `isexy-create-credit-purchase` | false | CAD catalog, gate |
   | `isexy-create-minute-purchase` | false | CAD catalog, chat subscription, gate |
   | `isexy-create-one-time-payment` | false | CAD catalog, gift checks + safeCheckoutMetadata |
   | `isexy-check-subscription` | false | restore through SQL, identity-checked |
   | `isexy-customer-portal` | false | gate, return to /my-subscription |
   | `isexy-payments-gate-status` | false | `configured`/`reason`/`firstWeekPromo`, webhook secret required |
   | `isexy-reset-allowances` | **true** (default) | + `expire_member_plans`; keep POST + secret |
   | `isexy-translate-message` | false | translation cache, caller checks |
   | `isexy-send-push-notification` | false | real web-push, settings honoured |
   | `isexy-send-notification-email` | false | settings honoured, throttle |
   | `isexy-send-missed-call-notification` | false | only after `record_missed_call` |
   | `isexy-send-whatsapp-call-notification` | false | caller/match checks |
   | `isexy-twilio-inbound-phone-line` | false | signature, one session per CallSid (`_shared/twilio.ts`) |
   | `isexy-twilio-phone-line-menu` | false | signature, escaped TwiML, menu |
   | `isexy-twilio-call-status` | false | `apply_twilio_call_status` |
   | `isexy-get-voice-greeting-url` | **true** (default) | staff review queue access |
   | `isexy-ai-chat` | false | trust: hand-off to a person for members only, one open chat per member |
   | `isexy-send-ticket-confirmation` | false | trust: sender `ISEXY_RESEND_FROM` (verify the domain first); only to the member's own sign-in e-mail (0015 K2, `_shared/ticket-confirmation-auth.ts`) |
   | `isexy-send-ticket-status-update` | false | trust: reads the ticket from the database, admins only, sender `ISEXY_RESEND_FROM` |
   | `isexy-send-verification-notification`, `isexy-send-whatsapp-otp` | false | only `_shared/env.ts` differs (`ISEXY_TWILIO_WEBHOOK_BASE` is ISEXY-only): no behaviour change, redeploy to keep the bundle equal to the repo |

   Not to deploy: `isexy-seed-profiles`, `isexy-subscription-resets`
   (quarantined by main; they differ only through `_shared/env.ts` and our
   edits to the latter, kept for a later review). Unchanged from main:
   `isexy-get-voice-reply-url`, `isexy-verify-iap-receipt`. The ads need no
   function.
3. **Client, right after 1-2**: merge origin/main into this branch (above),
   then merge PR #2 into `main` (Coolify and Render publish `main`; check
   `https://isexy.ca/release.json` shows the merge SHA). Do 1-3 in one
   window: with 0013/0014 applied, the client still served from main loses
   the writes they close (checked by a scan of main's `src/`): in-app video
   calls (`video_call_sessions` insert/update), chat read state and
   `matches` update after a send, "Who liked you" like-back (`swipes`
   insert) and the First Impression update, Referrals code, My Stars
   cash-out, Cuban signup flag, staff verified flag / Cuban review,
   scheduled calls, Double Hangout, forum posts. V1 has 0 member profiles
   (main's last count), so nobody is hit if the three steps follow each
   other. **0015 K breaks main's client harder**: it reads `profiles` and
   `support_tickets` with `select("*")` (useAuth, Ticket Tracking, the staff
   ticket pages), which members may no longer do (shadow-ban and staff-note
   columns are hidden), so from `--apply` until this branch is live a signed-in
   member of main's client gets "profile could not be loaded". Run step 3
   right after step 1. 0016 only adds a function main's client never calls.
4. **Owner secrets and accounts** (see [Needs the owner](#needs-the-owner)):
   Supabase function secrets: Stripe (test mode first) +
   `ISEXY_STRIPE_PRICE_CHAT_1MO`, `ISEXY_APP_URL`, VAPID, Resend
   (`ISEXY_RESEND_API_KEY`, `ISEXY_RESEND_FROM`), Anthropic, Twilio,
   `ISEXY_CRON_SECRET` (≥ 16 characters, the same value as the GitHub
   secret of `isexy-allowance-cron.yml`). Ads: TAKATAK publisher `isexy`
   and its 5 placements, then AdSense with `VITE_ADSENSE_CLIENT` in the
   Coolify/Render build environment (docs/ADS.md). Coolify build
   environment: `VITE_VAPID_PUBLIC_KEY`, TURN, `VITE_PHONE_LINE_NUMBER`,
   ads variables, and `VITE_GOOGLE_SITE_VERIFICATION` for Google Search
   Console (add `https://isexy.ca/`, verify, submit
   `https://isexy.ca/sitemap.xml`: `docs/DEPLOYMENT.md` › Google Search
   Console).
5. **After deploying**: one Stripe test purchase per kind (plan, Boost, Super
   Likes, credits, minutes), resend one event (`stripe events resend`) and
   check nothing changes; the buyer's ads disappear (`get_my_ad_status`
   → `recent_payment` or `plan`); a call between two members; a push; the
   scheduler run answering 200; a report and a staff review on
   `/admin/moderation`; a free member sees the house banner (or a TAKATAK
   ad) on `/discover`, none on a chat or `/premium`; 0015 K: a member's
   profile loads and an admin's ticket reply reaches the member's open Ticket
   Tracking without `admin_notes` in the realtime payload (trust.md › Left).

## Done

Every item was checked on a mocked backend (Playwright, 390x844) and, for SQL,
on a throwaway Postgres 16. After the trust + ads merge (2026-10-22):
typecheck clean, build OK, no new lint errors (98 errors, all pre-existing;
116 at 092107f, 148 at 336099c, 168 before the first pass), every e2e below
passes.

### Discover, likes, matches, sharing (wf/discover)

| Fix | Verified by |
|---|---|
| "Show me" filter no longer empties the deck (`women`/`men`/`everyone` values) | `e2e/discover-e2e.mjs` A9, A10 |
| Who liked you + Likes tab list real likers (new RPC `get_likes_received`); Gold/Platinum see who, others see a count and locked tiles (no identity sent) | discover-e2e C3-C5, D1, D2; `0013-smoke.sql` A1 |
| Platinum First Impression is really delivered (RPC `set_first_impression`, weekly allowance) | discover-e2e B1, B2; smoke A2 |
| Top Picks come from the member's own ranked feed (no liked/blocked people), Gold tap opens the profile | discover-e2e C1, C2, C2b |
| Phone layout of Discover (card no longer squeezed, sheets above the nav) | screenshots, discover-e2e |
| "It's a Match" opens chat the same way everywhere (`useChatOpener`) | discover-e2e A3, A4, C5, G3 |
| Drag / buttons / keys / undo | discover-e2e A1-A8, `e2e/smoke-swipe.mjs` |
| Share: real web-profile link, News and Community Stories deep links, `lib/share.ts` | discover-e2e E1-E4, F1-F3 |
| Honest copy (no fake "47 people nearby", no invented counts), Double Hangout settings save, Matches list in one RPC | discover-e2e G1-G4 |

### Accounts, profile, settings (wf/accounts, stopped by the usage limit after 14 commits, all verified)

| Fix | Verified by |
|---|---|
| Returning members never bounce to profile setup on a failed read; retry screen; "/" opens Discover | `e2e/accounts-auth-setup.mjs` (28 PASS) |
| Profile setup/edit, photos, bio, interests save and survive a failed refresh | `accounts-profile.mjs` (24 PASS) |
| Settings persist server-side (`user_preferences.settings`) and take effect in Discover: Discovery off, Incognito, min photos, has a bio, recently active, Block Contacts (both ways) | `accounts-settings.mjs` (54 PASS); smoke B1, B3 |
| Photo verification request (private bucket, one pending request, staff-only approval RPC) | accounts-settings; smoke B2 |
| Passport (Canada first, no dead buttons), delete-account dialog, sign-in code timer | accounts-settings, `accounts-signups.mjs` (26 PASS) |
| No horizontal scroll or covered control on any area page at 390x844 | `accounts-layout.mjs` (33 PASS) |

### Chat, messages, notifications (wf/chat)

| Fix | Verified by |
|---|---|
| Read state through RPC `mark_messages_read` (no client UPDATE of messages) | `e2e/chat-e2e.mjs` (39 PASS); smoke C1 |
| Optimistic send, failed message stays with Retry, auto-resend when back online | chat-e2e, `smoke-chat.mjs` |
| History in pages of 50, keeps your place, "N new messages" pill, day separators | chat-e2e |
| Translation cache (Claude called once per message and language) | chat-e2e |
| Presence ("In this chat now"), no push/email while the other member is watching; `last_message_at` by trigger | chat-e2e; smoke C2 |
| Realtime channels no longer die when the nav remounts (topic per mount) | chat-e2e websocket mock |
| Bottom-nav badges: Likes = pending likes, Chat = unread (RPC `get_my_badge_counts`) | `chat-notifications-e2e.mjs` (21 PASS); smoke C3 |
| Push really sent (`web-push`), opt-in prompt, notification settings saved and honoured by the email/push functions | chat-notifications-e2e (sending itself not run: no VAPID keys) |
| Group chat loads (RLS recursion fixed), no posting as someone else | chat-notifications-e2e; smoke C4 |
| Missed-call banner, call notifications open the chat, locked chats show the contact sheet | chat-notifications-e2e |

### Video and phone calls, Phone Line, Twilio (wf/calls)

| Fix | Verified by |
|---|---|
| Connected calls were cut off at once ("out of minutes": `credit_transactions` CHECK refused `spend`) | `calls-smoke.sql` 1 |
| In-app calls run on session RPCs (`start_call` → `answer_call` → `mark_call_connected` → `charge_call_minute` on the server clock → `end_call` with settlement); members no longer write `video_call_sessions` | `e2e/calls-e2e.mjs` (61 PASS, two browsers, real WebRTC with fake devices); calls-smoke 2 |
| ICE restart with a visible "Reconnecting", give-up after 25 s, connect timeout, per-call signaling topic, hang-up on tab close | calls-e2e |
| Camera blocked → audio only; mic blocked → clear screen, nobody rings; speaker on/off, switch camera, "Tap to hear" when autoplay is blocked; every track stopped on hang-up | calls-e2e |
| Ring timeout → `record_missed_call` (caller only, once per call); the callee opened from a push sees a call already ringing | calls-e2e; calls-smoke 3 |
| Phone Line calls really ring the receiver, billing starts only when media connects; TURN relay for strangers when configured | calls-e2e sections 8-9; calls-smoke 4 |
| Twilio IVR: signature over the public URL (constant-time), escaped TwiML, caller = verified number + 18+ from the birth date, one session per CallSid, menu and browse keys, statuses only move forward | `e2e/calls-twilio-test.mjs` (43 PASS); calls-smoke 5 |
| One voice recorder (WAV 16 kHz, so Safari and Twilio can play it; mic released on stop/leave/90 s) for greetings and replies | `e2e/calls-phone-line-pages.mjs` (52 PASS) |
| Voice profile: banned stays banned, owners cannot self-approve, a greeting goes only on your own voice profile; hub statuses; "Use the phone line by phone" + link my phone | calls-phone-line-pages; calls-smoke 6 |
| Staff review queue for voice greetings (Browse voices was always empty) and in-app calls list in `/admin/call-tests` | calls-phone-line-pages |
| TURN/STUN/phone number variables documented (`docs/DEPLOYMENT.md`, `V1-MIGRATION.md` 3.6, 3.9) and passed by the CI build | review |

### Points, credits, loyalty, boosts, payments (wf/rewards)

| Fix | Verified by |
|---|---|
| Stripe webhook through atomic, idempotent SQL (`fulfill_stripe_payment`, `apply_stripe_subscription`, `apply_chat_subscription`); browser metadata no longer decides what is credited or to whom; CAD everywhere; SMS-only members can pay | `rewards-smoke.sql` (88 PASS); functions type-checked (not run against Stripe) |
| One plan table (Gold 5 Super Likes a week + 1 Boost a month, Platinum unlimited Super Likes + 3 First Impressions a week); `refresh_member_plan` picks the best active source (Stripe, code, reward, staff) | rewards-smoke R3; `e2e/rewards-e2e.mjs` (86 PASS) |
| Purchased Super Likes and Boosts land in the wallet (`get_my_wallet`, `use_boost`); credits convert to call minutes (`convert_credits_to_minutes`) | rewards-e2e; smoke R5, R6, R10 |
| Payments not configured / paused: pages say so, buttons disabled; same-tab checkout (no blocked popup) and a real return screen; promo only when the Stripe coupon exists | rewards-e2e |
| Restore Purchase replays missed one-time purchases (idempotent); Redeem code shows the tier really granted and never downgrades a paid plan | rewards-e2e; smoke R7 |
| Loyalty Rewards real (points, streak, history, server-side redeem); streak counted on the server with its rewards; referral codes work for every friend | rewards-e2e; smoke R2, R9 |
| Every browser write of protected data goes through an RPC/function (referral code, Cuban flag, verified flag, star cash-out, streak badges) | rewards-e2e last check (no protected write during the whole run) |
| Reward pages behind sign-in; Profile/Settings show Boosts from the wallet; `check_promo_eligibility` and the allowance resets are service_role only | rewards-e2e; smoke R8, R11 |

### Integration

- `supabase/isexy-migrations/0013_app_completion.sql` (0004 on this branch before the main merge): all SQL of the five
  branches in one idempotent isexy migration (parts A discover, B accounts,
  C chat, D calls, R rewards; the header lists each part and why; one CHECK
  widening block for `spend` + `referral_bonus`; one definition per function).
  Tested exactly like the CI `migrations` job: `v1-mock.sql`, `migrate.sh`
  dry run, `--apply`, re-run "up to date", guard silent; 0013 re-applied on
  top of itself. Smoke tests (allowed and forbidden calls per RPC/policy):
  `0013-smoke.sql` 34, `calls-smoke.sql` 101, `rewards-smoke.sql` 88 (95 after the main merge), all
  pass. **Not applied anywhere.** `docs/handoff/{accounts,chat,calls,rewards}.sql`
  are kept as branch notes only (marked FOLDED).
- Pass B (calls + rewards): merges conflicted only in `WORKLOG.md` and
  `e2e/README.md`; `isexy-send-missed-call-notification` now needs the call
  `record_missed_call` marked missed (same match and caller, under 5 minutes)
  and never notifies twice; `types.ts` also lists the service_role RPCs the
  functions call; `_shared/payments.ts` lint fix.
- Pass A (discover + accounts + chat): see `integration-a.md` (Matches.tsx,
  ContactMethodModal, push files, `pb-40` on member pages, live-chat topic).

## Trust area (wf/trust)

Branch `wf/trust` (worktree `.claude/worktrees/trust`), **merged into this
branch on 2026-10-22**: PR #2's heads 30caf62 and 092107f merged in, the trust work finished,
tested (2026-10-22) and reviewed as a malicious member and a malicious
moderator. Details, defect list, decisions, adversarial review:
[docs/handoff/trust.md](handoff/trust.md).

| Fix | Verified by |
|---|---|
| Chat no longer refuses ordinary messages (contact-details patterns with word boundaries); contact-sharing strikes recorded on the server (24 h, 7 days, permanent) and enforced by the messages trigger, which also refuses suspended accounts | `trust-smoke.sql` T1, T6 |
| Block and report through RPCs (idempotent block, one pending report per pair, 20 a day, no self-report); blocked members hidden both ways (profile rows of people who blocked you, Likes sent, group chat, chat links, web profile, forum, Phone Line voice inbox) | trust-smoke T2, T5; `e2e/trust-e2e.mjs` A1-A4 |
| Every staff action is a SECURITY DEFINER RPC checking has_role and writing the audit log: warnings + messaging restriction, lift, shadow ban, suspend/reinstate, verify (`staff_set_profile_verified`), name/bio edit, report review, roles (grant/list, admin only), tickets (admin only, main's 0009 rule), live chat accept/close | trust-smoke T3-T6; trust-e2e B3-B9, C2-C4 (no direct write of profiles/reports/warnings/tickets/roles/blocks) |
| Staff pages: `/admin` (one stats RPC, revenue/tickets admin only), `/admin/moderation` (reports, restrictions, attempts, photo checks, voice greetings), `/admin/verifications` (photo checks; Cuban ID on hold, admin only), `/admin/agent` (live chat, phone layout), `/support` (real tabs, saved replies, audit log); moderators admitted where the RPCs allow them; a moderator on an admin-only page lands on `/admin` | trust-e2e B1-B8, C1-C4 |
| Tickets: guests track by number + e-mail (`get_ticket_status`; since 0015 K2 a guest ticket's status only, see the follow-ups row); ticket e-mails from `ISEXY_RESEND_FROM`; status e-mail function admin only | trust-smoke T3; trust-e2e A8, C2 |
| Assistant: streamed answers (last line read without a newline); members reach a person inside the widget; guests are offered sign-in or a ticket | trust-e2e A9 |
| 404 branded EN/FR with in-app links; EN/FR button shows EN/FR and has a name; Help search opens the Help Centre; back buttons stay in ISEXY; bottom-nav tab stays highlighted on nested pages | trust-e2e A5-A7 |
| Adversarial pass (proven first: 33 T9 checks failed on the WIP 0015): moderators no longer write warnings, live chat sessions or their own plan/limits/badge directly; never act on themselves (reports about them, own verification, photo check, voice greeting); reports about staff for admins only; a suspended staff account loses every staff tool; reporters do not read reviewed reports; the blocker's photos, Phone Line profile and greeting are hidden from the blocked member, photos signed-in only; a member's live chat can only carry their own assistant chat | trust-smoke T9 (78 checks); security-smoke A |
| Member-written HTML/script (reports, chat attempts, tickets, audit reasons) renders as text on the staff pages; Cuban ID evidence (on hold) opens through signed URLs, other schemes never opened | trust-e2e D1-D5 |
| **Privacy follow-ups (0015 K, wf/followups, proven first: 27 T10 checks failed without K)**: ticket staff notes hidden from members by column privileges, admins read them through `staff_list_tickets`; a signed-in member files tickets under their sign-in e-mail only (phone-only: no e-mail address), confirmation e-mails only to that address; tracking by number + e-mail shows a guest ticket's status only (content and reply to the owner or someone signed in with that e-mail; a member's ticket to its owner only); shadow bans hidden from members by column privileges (no probing either), staff read them through `staff_get_shadow_bans`; the app names its profile and ticket columns (`MEMBER_PROFILE_COLUMNS`) | trust-smoke T10 (50), T3, T6; security-smoke D2; Deno `ticket-confirmation-auth`; trust-e2e A8, A10-A12, B3, C2; rewards-e2e restore; column-privilege watch in every e2e suite ([trust.md › Privacy follow-ups](handoff/trust.md#privacy-follow-ups-0015-k-wffollowups-2026-10-23)) |

**Deploy:** part of the [deploy plan](#production-state-and-deploy-plan)
above since the merge into this branch: 0015 in step 1 (with 0013, 0014,
0016), `isexy-ai-chat`, `isexy-send-ticket-confirmation` and
`isexy-send-ticket-status-update` in step 2 (`verify_jwt = false`; verify the
Resend sending domain first, step 0), the client in step 3. Before the
merge it was tested alone on 092107f (trust.md); after the merge the whole
branch was tested again (see the work log line of 2026-10-22).

Still open in the area: account deletion stays a ticket (staff delete by
hand); Cuban ID review on hold (bug fix only: evidence links); staff pages
English only; a guest can still send a ticket from a member's address (it is
marked "Sent without signing in" in that member's list, content and replies
stay with the address's owner); since 0015 K a new `profiles` or
`support_tickets` column needs its own GRANT to be readable by members. Full
list: trust.md › Left.

## Left (ordered by member impact)

| # | What | Exact next step |
|---|---|---|
| 1 | Nothing new works on V1 until 0013 + 0014 and the functions are deployed (Who liked you "on their way", unread never clears, settings "saved on this device", translation "unavailable", calls cannot start, wallet falls back to table reads, Loyalty "not switched on yet") | [Deploy plan](#production-state-and-deploy-plan) steps 1-2 |
| 2 | `deno check` ran locally for the first time in the merge stage (Deno 2.5.6 from npm, scratchpad): every `isexy-*` function and main's five Deno tests pass | Confirm on CI for this push |
| 3 | Calls between two phones on mobile data often never connect without TURN | Owner: TURN server + `VITE_TURN_URL`/`VITE_TURN_USERNAME`/`VITE_TURN_CREDENTIAL` (see Needs the owner) |
| 4 | Push cannot be signed (no VAPID private key) | Owner: see Needs the owner; then a real-device test push (if `crypto.createECDH` fails on the edge runtime, switch to `jsr:@negrel/webpush`) |
| 5 | Payments say "not open yet" until Stripe is configured | Owner: Stripe secrets, prices, webhook (see Needs the owner); one test purchase per kind, resend one event and confirm nothing changes, then `ISEXY_PAYMENTS_LIVE_ENABLED=true` |
| 6 | Chat needs Premium or a chat unlock, and nothing can be bought pre-launch | Decided by the owner on 2026-12-31: chat stays paid. Nothing to change in code; members can chat once payments open (#5) |
| 7 | Theme is still coral pink, BRAND.md says electric blue on deep navy | Change `--primary`/`--secondary` (and the `to-pink-500` gradients, e.g. `AIChatWidget.tsx`) in `src/index.css` per BRAND.md, then re-run `accounts-layout.mjs` |
| 8 | Greetings and replies recorded before wf/calls are WebM/MP4: Twilio cannot play them (browse by phone reads name + headline) and Safari cannot play WebM | Owner: ask those members to re-record, or add a server-side transcode to WAV |
| 9 | No e-mail when a match forms (the push is sent by `src/lib/likes.ts`, needs the VAPID keys of #4) | Send it from a DB webhook on `matches` INSERT (service role): the e-mail function accepts only `new_message` from members |
| 10 | Distance, Go Global, "further away" and "out of range" work in code (0018) but not on V1 | Deploy 0018. People in range come first; members further away follow unless the member turned that off |
| 11 | First Impression contact check now also runs in `set_first_impression` (0019), but not on V1 | Deploy 0019. The patterns are copied from `useContentModeration`: change both together |
| 12 | Active Status, Send Read Receipts, Photo Verified Chat and the "who I'd like to see" filters work in code (0018) but not on V1 | Deploy 0018. Left: `profiles.last_active_at` and `messages.is_read` are still readable by a direct API call, so the first two are hidden in the app only |
| 13 | Double Hangout half-built; group chats are never created | Pair deck + RPC writing `double_date_swipes`, creating `double_date_matches`, `group_chats` and 4 `group_chat_members` on a mutual like; or hide the entry |
| 14 | Photos and voice messages in chat work in code (0019: private bucket `isexy-chat-media`, received photos blurred until tapped) but not on V1; the app says "not available yet" until then | Deploy 0019. Left: staff cannot open a reported photo from the admin pages (Supabase dashboard only), and files are not removed when an account is deleted |
| 15 | The phone menu (IVR) speaks English only | Owner's French wording, then a language choice in `mainMenu` (`supabase/functions/_shared/twilio.ts`) with a fr-CA Polly voice (e.g. `Polly.Chantal`) |
| 16 | The floating assistant button (`AIChatWidget`, right-4 bottom-20) covers the right end of sticky bottom bars on phones | Phone Line and buy pages are handled (`pb-40`/`pr-20`, `HIDDEN_ON`); check other pages with a sticky action bar the same way |
| 17 | Done 2026-12-31: toasts show at the top on `/discover` | - |
| 18 | Main removed the Premium countdown (decision 19: no offer the payment server does not enforce); create-checkout still applies `ISEXY_STRIPE_COUPON_FIRST_WEEK` when asked with `promo: true`, but no page asks any more | Owner: show the first-week offer without a timer (the coupon is real in Stripe), or drop the coupon path; delete the dead `PromoOfferBanner.tsx` / `PromoCountdownBanner.tsx` |
| 19 | Settings screens with no backend (Top Picks visibility, Q&A Events, Friends in Common, Introductions, Swipe Surge) | Owner keeps or removes them; if kept, a jsonb column in `user_preferences` replaces `useDeviceSetting` |
| 20 | Undo is free on every plan and does not refund the like | Owner decision; if gated, check `entitlements_cache.unlimited_rewinds` before `deck.undo()` and refund through an RPC |
| 21 | Web profile links need sign-in; direct `/web-profile/:id` links ignore Incognito/Discovery off | If the owner wants public links: `profiles.web_profile_enabled` + SECURITY DEFINER `get_web_profile(id)`; apply the privacy settings there |
| 22 | Done 2026-12-31: `/matches-list` redirects to `/matches` | - |
| 23 | Likes badge counts only likes since the last visit to Likes (0019), but not on V1 | Deploy 0019 |
| 24 | Push categories with no sender (super likes, top picks, swipe surge, boost expiring, likes frequency) | Wire each when its feature emits an event, using the keys in `notification_settings.push` |
| 25 | Email throttle is per function instance | Store `last_notified_at` per (match, recipient) |
| 26 | English-only strings on every page touched in these passes (calls, Phone Line, rewards pages, payment notices too); UI text has no FR layer (`useLanguage` only sets the chat translation language) | Move them into the i18n mechanism the language owner picks (EN + Canadian FR) |
| 27 | Explore labels "Just for Fun" / "Free Tonight" may read as dating | Owner reviews `categoryTitles`/`categoryInterests` in `CategorySwipe.tsx` and `Explore.tsx` |
| 28 | Swipe drag only tested with mouse pointer events; calls only with Chromium fake devices | Real iOS Safari + Android Chrome check (swipe, a call on mobile data with TURN) |
| 29 | `public/og-image.png` says "Premium dating between Canada & Cuba"; Discover empty state mentions Cuba; Cuban Rewards has no backend (`cuban_points*` tables do not exist in isexy; the page says "not available yet") | Waiting on the owner's hero image decision and the Cuba hold |

## Needs the owner

**Function secrets on V1** (ISEXY_ prefix; `_shared/env.ts` reads them first):

| Secret | For | Note |
|---|---|---|
| `ISEXY_VAPID_PUBLIC_KEY`, `ISEXY_VAPID_PRIVATE_KEY` | push | generate with `npx web-push generate-vapid-keys` |
| `ISEXY_VAPID_SUBJECT` | push | optional, `mailto:` address or site URL |
| `ISEXY_RESEND_API_KEY` | message / missed-call emails | |
| `ISEXY_RESEND_FROM` | emails | optional, default `notifications@isexy.ca` (verify the domain in Resend) |
| `ISEXY_APP_URL` | links in emails/pushes, Stripe return URLs | set it: HTTPS, no credentials (`_shared/app-url.ts` refuses others); default `https://isexy.ca` |
| `ISEXY_ANTHROPIC_API_KEY` | chat translation, assistant | |
| `ISEXY_STRIPE_SECRET_KEY`, `ISEXY_STRIPE_WEBHOOK_SECRET` | payments | live key (owner rule: LIVE only); without both the pages say "Payments are not open yet" |
| `ISEXY_STRIPE_PRICE_{PLUS,GOLD,PLATINUM}_{WEEK,MONTH,SIX_MONTHS}` | plans | optional since 2026-12-31: the 9 live CAD prices are listed in `_shared/plan-prices.ts` |
| `ISEXY_STRIPE_PRICE_CHAT_1MO` | chat subscription | recurring CAD price; without it "not available yet" |
| `ISEXY_STRIPE_COUPON_FIRST_WEEK` | first-week offer | optional 50 % "once" coupon; no page offers it since the main merge (Left #18) |
| `ISEXY_PAYMENTS_LIVE_ENABLED` | payments | `true` opens the sales: set it last |
| `ISEXY_CUBA_SALES_ENABLED` | donations, top-ups, food for Cuba | on hold: refused (503) unless `true` |
| `ISEXY_TWILIO_ACCOUNT_SID`, `ISEXY_TWILIO_AUTH_TOKEN` | phone line by phone | `ISEXY_TWILIO_WEBHOOK_BASE` only behind a custom domain |
| `ISEXY_CRON_SECRET` | `isexy-reset-allowances` | at least 16 characters; the same value as the GitHub Actions secret `ISEXY_CRON_SECRET` used by `.github/workflows/isexy-allowance-cron.yml` (daily POST with the anon JWT: the function keeps verify_jwt=true) |

**GitHub Actions** (from main's task queue, still open): secrets
`ISEXY_DB_URL` and `SUPABASE_ACCESS_TOKEN` are missing, so the deploy jobs
skip themselves (migrations and functions were deployed by hand so far);
`ISEXY_CRON_SECRET` for the daily allowance workflow.

**Stripe account shared with other TAKATAK products?** Safe since 2026-12-31:
every ISEXY sale carries `metadata.app = "isexy"` and the webhook answers 200
and does nothing for any checkout or subscription without it. Deploy the
webhook and the four checkout functions together.

Stripe webhook endpoint `.../functions/v1/isexy-stripe-webhook` with events
`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`customer.subscription.created|updated|deleted`. Twilio number: Voice
webhooks to the inbound and status functions (`docs/V1-MIGRATION.md` 3.6).
WhatsApp secrets: unchanged, see `docs/V1-MIGRATION.md` §3.

**Build env (Render/Coolify)**: `VITE_VAPID_PUBLIC_KEY` = the same public key
(the hard-coded fallback key has no known private half);
`VITE_TURN_URL` (older name `VITE_TURN_URLS`), `VITE_TURN_USERNAME`,
`VITE_TURN_CREDENTIAL` (a TURN server is needed for calls on mobile data);
optional `VITE_STUN_URL`, `VITE_PHONE_LINE_NUMBER` (the Twilio number shown in
the app). Ads (optional, [Ads (0016)](#ads-0016)): `VITE_ADSENSE_CLIENT`, then
`VITE_ADSENSE_SLOT_*` after AdSense approval; `VITE_TAKATAK_ADS_*` only to
change the defaults. Google Search Console (optional): `VITE_GOOGLE_SITE_VERIFICATION`
(the token of its "HTML tag" method), then submit `https://isexy.ca/sitemap.xml`
(`docs/DEPLOYMENT.md` › Google Search Console). Existing: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
`VITE_SITE_URL`. See `docs/DEPLOYMENT.md` › Variables and `.env.example`.

**Dashboard**: none new for 0013 (the `isexy-photo-verifications` bucket and its
policies come with the migration; `call_sessions` joins Realtime through the
migration; the `isexy` schema is already exposed). Resend: verify the sending
domain for `ISEXY_RESEND_FROM`.

**Ads** (docs/ADS.md): on TAKATAK (takatak.ca), publisher `isexy` with
allowed origins `https://isexy.ca`, `https://www.isexy.ca`,
`https://isexy.onrender.com` and the placements `isexy-discover-banner`,
`isexy-list-banner`, `isexy-feed-inline`, `isexy-profile-banner`,
`isexy-content-inline` (no screen yet: a seed script like
`scripts/seed-ahmv-ads-publisher.ts`), Direct campaigns linked to them,
`ADS_EVENT_SIGNING_SECRET` for counting. Google AdSense: apply with
isexy.ca after setting `VITE_ADSENSE_CLIENT`, keep Auto ads off, one unit per
placement after approval, Privacy & messaging consent message.

**Decisions**:
1. Chat rule pre-launch: Premium or a chat unlock (current) or relaxed?
2. Default Discover distance before the distance filter is enforced (all profiles default to 80 km).
3. Undo/rewind: free or Plus-only ("Unlimited Rewinds" in the plans)?
4. Keep or remove Top Picks visibility, Q&A Events, Friends in Common, Introductions, Swipe Surge screens.
5. Public profile links (opt-in) or members-only (current)?
6. May the push function delete subscriptions whose endpoint answers 404/410 (kept today: no-delete rule)?
7. Old WebM/MP4 voice greetings and replies: ask members to re-record, or transcode server-side?
8. French wording for the phone menu (IVR).
9. Moderators review voice greetings and photo checks and answer live chats on wf/trust (`/admin/moderation`, `/admin/agent`); tickets stay admin only (main's 0009). Keep or narrow?
10. Keep the Premium 30-minute promo countdown (device only)? Delete `PromoOfferBanner.tsx`?
11. Explore category wording; hero/OG image; Cuba items stay on hold (Cuban Rewards has no backend).
12. Tickets a guest sends from a member's e-mail address: keep listing them (marked "Sent without signing in") for the member who owns that address, or list only the tickets a member sent signed in (0015 K2 already keeps their content and our replies with the address's owner)?

## How to run the checks

```bash
npm run typecheck
NODE_OPTIONS="--import=./e2e/no-network.mjs" npm run build   # add VITE_PHONE_LINE_NUMBER="+1 514 555 0100" for calls-phone-line-pages
npm run lint                          # 98 errors, all pre-existing (116 at 092107f)
npx vite preview --port 4173 --strictPort --host 127.0.0.1 &
node --import ./e2e/offline-browser.mjs e2e/<file>.mjs [args]   # see e2e/README.md
node --experimental-strip-types --no-warnings --import ./e2e/calls-twilio-loader.mjs e2e/calls-twilio-test.mjs
```

Database, on a throwaway local Postgres 16 only (never V1), as CI does:

```bash
export ISEXY_DB_URL=postgresql://postgres@localhost:<port>/postgres
psql "$ISEXY_DB_URL" -X -q -v ON_ERROR_STOP=1 -f scripts/isexy/test/v1-mock.sql
scripts/isexy/migrate.sh && scripts/isexy/migrate.sh --apply && scripts/isexy/migrate.sh   # last one: "up to date"
for t in adult-profiles allowance-rpc-permissions privileged-rpc-permissions support-ticket-staff-fields atomic-credit-checkout atomic-boost-checkout; do
  psql "$ISEXY_DB_URL" -X -v ON_ERROR_STOP=1 -f scripts/isexy/test/$t.sql   # main's assertions (each rolls back)
done
for t in 0013-smoke calls-smoke rewards-smoke security-smoke live-functions-compat trust-smoke ads-smoke; do
  printf 'BEGIN;\n\\i scripts/isexy/test/%s.sql\nROLLBACK;\n' $t | psql "$ISEXY_DB_URL" -X -q -v ON_ERROR_STOP=1
done   # -v ON_ERROR_STOP=1: without it psql exits 0 even when a smoke file fails (CI runs the same loop)
```

Production simulation (what V1 will see): a fresh database with v1-mock and
only 0001-0012 applied (e.g. `migrate.sh --apply` from a copy of the repo
holding only 0001-0012), then from the real checkout the dry run must list
only 0013, 0014, 0015 and 0016; `--apply`, re-run, all SQL tests (see
merge-main.md §3).

The sandbox does not let the `postgres` user into the scratchpad: the data
directory has to live elsewhere (e.g. a new folder under `/var/tmp`).

Edge functions: CI runs `deno check` and main's Deno tests. Deno is not
installed here, but `npm install deno@2.5.6` in a scratch folder gives a
working binary (`DENO_CERT=/root/.ccr/ca-bundle.crt DENO_NO_PACKAGE_JSON=1`,
`deno check supabase/functions/isexy-*/index.ts`, `deno test scripts/isexy/test/<name>.test.ts`).

## Security and DB performance (0014)

`supabase/isexy-migrations/0014_security_and_performance.sql` (0005 on this
branch before the main merge; not applied anywhere; the header lists each
part and what main's 0004/0005/0008 already did). Audit, reasons and what was left alone:
[docs/handoff/security.md](handoff/security.md).

| Closed | How | Verified by |
|---|---|---|
| Members could UPDATE their own plan, limits, verified flag, shadow ban, promo, `is_cuban`, `referral_code`, ids, `created_at`, `is_active` (ban) on `profiles`, or INSERT a profile with them | BEFORE INSERT OR UPDATE trigger `profiles_protect_columns`: refused (42501) for `authenticated`/`anon` unless staff; RPCs (SECURITY DEFINER) and the service role unaffected. grep of src/: no member write sets one | `security-smoke.sql` A (refused writes, plus profile edit, settings save, signup insert, `set_my_cuban_flag`, `get_my_referral_code`, staff, service role) |
| Member INSERT/UPDATE on `credit_transactions`, `boost_transactions`, `boost_wallets`, `allowances`, `star_transactions`, `gift_transactions`, `coupon_redemptions`; INSERT `missed_calls` for anyone; UPDATE of any message column in own matches | Policies dropped (SELECT kept); writes go through the RPCs/functions | security-smoke B1 (+ wallet, boost, credits, mark_messages_read, call RPCs, record_missed_call still work) |
| Same class found by the audit: swap the other member of a match; direct swipes (skip like limits); fake completed referrals; star cash-out with any amount; planted translations; violations filed against others; forum posts as someone else / self-pinned; scheduled calls with strangers; Double Hangout pairs forced active or swapped; self-approved Cuban verification; photo uploads into another member's folder | Policies dropped or tightened, guard triggers on `scheduled_calls` and `double_date_pairs` | security-smoke B2 |
| `get_admin_users` listed every staff member to anyone; anyone could run `purge_old_telemetry`/`cleanup_expired_otps`/`calculate_profile_score`; anon EXECUTE on member RPCs; TRUNCATE/TRIGGER/REFERENCES and `setval` for anon/authenticated | Staff only / service_role only (the first three by main's 0008, live) / anon revoked / grants revoked (also for future isexy tables) | security-smoke B3, B4 |
| 51 unindexed foreign keys; 133 policies calling `auth.uid()`/`has_role(auth.uid())` per row; `normalize_gender` without search_path; redundant `swipes_swiper_idx` | 41 covering indexes (10 more are main's 0005); static ALTER POLICY to `(select auth.uid())` / `(select isexy.has_role(...))` (same logic, checked policy by policy) behind a fingerprint guard, generated by `scripts/isexy/gen-rls-initplan.sh`: 131 policies after the main merge (main's 0010 ticket policies already evaluate once); search_path: main's 0004; index dropped (duplicate UNIQUE constraints kept) | security-smoke C; migration test |

Migration test (as CI, local Postgres 16): mock, dry run, `--apply`, re-run "up
to date", guard silent; 0014 re-applied on itself is a no-op. After the main
merge (0001-0014, and the production simulation 0001-0012 → 0013, 0014): main's
six SQL assertions pass, smoke 0013 34, calls 101, rewards 95, security 105,
all PASS. CI's `migrations` job runs main's assertions after the apply and the
four smoke files after the re-run. Before this pass the security smoke file
failed 60 checks on 0001-0004 (the holes were real).

Left (not changed here; details in security.md › Looked at and left alone):

| What | Next step |
|---|---|
| Staff ban button (`AdminDashboardFull` → `profiles.is_active`) changes nothing: no staff UPDATE policy on `profiles` | Done on wf/trust: `staff_set_account_active` (0015 E) |
| `useContentModeration` inserts `user_warnings` as the member (staff-only policy): progressive bans never record | Done on wf/trust: `record_contact_sharing` + messages trigger (0015 C, D) |
| Reporter can set `reports.status` on INSERT | Done on wf/trust: INSERT check pending/unreviewed/not self (0015 B4) |
| Every member reads every column of every active profile (`blocked_contacts`, coarse location, plan; the shadow ban and its reason are hidden since 0015 K3) | Owner/next pass: hide more columns the same way (column privileges, as 0015 K), or a member-facing view/RPC with the public columns |
| Chat unlock and Plus-only settings (Incognito, Recently Active) enforced in the UI only | After owner decision #1: `messages` INSERT check / settings RPC |
| A policy added or changed later makes 0014 C2 stop | Only if 0014 itself is edited: later migrations (0015) write policies in the `(select auth.uid())` form, and 0014 re-run after 0015 says "already applied" |

(Fixed by main meanwhile, live: members could change `status`/`priority`/
`assigned_to`/`response` of their own ticket, and the ticket policies read
`auth.users`: main's 0009 trigger and 0010 policies.)

## Ads (0016)

Branch `wf/ads` (owner guide: [docs/ADS.md](ADS.md)), **merged into this
branch on 2026-10-22** after wf/trust; 0016 runs after 0015 and uses its
`is_staff()` (admin or moderator, not suspended). Free members see small
labelled banners, **anyone who pays for anything sees none**. Each slot asks
TAKATAK ads first (`POST {VITE_TAKATAK_ADS_URL, default https://takatak.ca}/api/ads/serve`,
publisher `isexy`), then Google AdSense (only when `VITE_ADSENSE_CLIENT` and the
slot's `VITE_ADSENSE_SLOT_*` are set), then the house banner "Go ad-free with
ISEXY Plus". Nothing is deployed.

| Done | Where | Verified by |
|---|---|---|
| Who is ad-free, decided on the server: staff (`is_staff()`, 0015), any active plan (Stripe, code, reward, staff grant, profile plan), active chat subscription, any successful payment in the last 30 days (credits, minutes, Super Likes, Boosts, gifts sent, donations, a Stripe plan period started in the window); browser shows nothing until it knows, fails closed | `0016_ads.sql` `isexy.get_my_ad_status()` (SECURITY DEFINER, STABLE, pinned search_path, authenticated only), `src/hooks/useAdFree.ts` | `ads-smoke.sql` (33 checks, in CI), ads-e2e E1-E4 |
| 5 spaces (Discover strip, lists after the 3rd row, feeds every 6 items, Profile/Settings, public content pages) with reserved height; never on chat, calls, purchase/checkout, sign-in/onboarding/setup, staff, legal, 404 | `src/lib/ads.ts`, `src/components/AdSlot.tsx`, 15 pages | ads-e2e L1-L4, A1-A7, B1-B6, F1-F2, H1-H2 |
| TAKATAK contract (serve, impression after 1 s at 50 % visible, click through `clickUrl`), ad text never HTML, `javascript:` refused, no cookies sent | `src/lib/ads.ts` | ads-e2e L5-L6, A2-A6, D8-D11 |
| AdSense fallback: one script, non-personalized (`requestNonPersonalizedAds = 1`) without the Advertising consent, unfilled/blocked → house banner; `ads.txt` + `<meta name="google-adsense-account">` written at build only with `VITE_ADSENSE_CLIENT` | `src/lib/ads.ts`, `vite.config.ts` | ads-e2e D1-D7, I1-I2, P1-P6 (plain build: no Google request) |
| "Advertising" consent choice (banner + Cookie Policy toggles, which now save the real consent); Privacy Policy §12 and Cookie Policy "Advertising" sections in EN + FR (TAKATAK ads, AdSense and its cookies, partner-sites and adssettings links, personalized only with consent, ad-free for paying members) | `src/lib/consent.ts`, `ConsentBanner.tsx`, `AdvertisingPolicy.tsx`, `Privacy.tsx`, `CookiePolicy.tsx` | ads-e2e D3-D6, J1-J8 |
| Ads go away right after a purchase (status re-read on the checkout return); plan pages say "No ads" | `useCheckoutReturn.ts`, `Premium.tsx`, `subscriptionTiers.ts` | review |
| Content-Security-Policy: none exists (index.html, vercel.json, nixpacks/Coolify, Apache example), so none added; the hosts a future CSP must allow are in docs/ADS.md | — | grep |

Owner steps (details in docs/ADS.md): **TAKATAK**: create publisher `isexy`
(allowed origins `https://isexy.ca`, `https://www.isexy.ca`,
`https://isexy.onrender.com`, category `social`) with placements
`isexy-discover-banner`, `isexy-list-banner`, `isexy-feed-inline`,
`isexy-profile-banner`, `isexy-content-inline`; link TAKATAK ADS Direct
campaigns to them (network campaigns need no link); `ADS_EVENT_SIGNING_SECRET`
on TAKATAK for counting. **AdSense**: apply with isexy.ca, set
`VITE_ADSENSE_CLIENT=ca-pub-…` as a Coolify (and Render) build variable and
redeploy (verification tag + `/ads.txt`), keep Auto ads off; after approval one
responsive display unit per space → `VITE_ADSENSE_SLOT_*`, redeploy; Privacy &
messaging consent message (European regulations; Canada if offered).
The 30 days: `c_ad_free_after_payment` (0016, or a new migration once
applied) + `AD_FREE_DAYS_AFTER_PAYMENT` (`src/lib/ads.ts`) + ads-smoke.

Left: AdSense itself was only tested against a stub (no account yet); TAKATAK
was tested against a mock of its contract (no request to takatak.ca); the
Discover AdSense unit sits right above the bottom nav (start without
`VITE_ADSENSE_SLOT_DISCOVER` if Google flags accidental clicks); the rest of
the Privacy and Cookie policies is still English only (Left #26).
