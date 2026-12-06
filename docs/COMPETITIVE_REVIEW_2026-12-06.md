# ISEXY — Competitive review (2026-12-06)

## Direct competitor reviewed: DistantFrenz

Public product page: https://distantfrenz.com/about (reviewed 2026-12-06).

DistantFrenz describes itself as an 18+ safe-for-work social community for making friends. Its public feature description includes:
- public member profiles with photos, bios, custom layouts and links;
- photos and stories;
- one daily “Real Talk” question answered by members;
- following other members and commenting;
- paid member messaging, tipping, voice/video calls and monthly credits;
- explicit safety, acceptable-use, consent and anti-trafficking policies.

## ISEXY comparison based on repository README and current product routes

ISEXY already provides member profiles, Discover, likes, chat with live translation, group chat, voice/video calls, Phone Line, News/Community Stories, moderation/reporting/blocking, an AI concierge, loyalty and payment infrastructure.

The useful gap identified in the code search is a member-facing daily conversation prompt. A repository search found no existing “Real Talk”/daily member question feature. This is a narrow addition aligned with ISEXY’s established Canadian 18+ friendship/conversation positioning.

## Recommended ISEXY adaptation

Build a daily prompt in Community Stories:
1. One server-selected prompt per day, with French (Québec) and English copy.
2. Short member answers and threaded comments.
3. Reuse existing member identity, block/report, moderation and staff audit controls.
4. Apply rate limits and anti-spam protections.
5. Keep prompts non-dating and non-explicit; do not expose precise member locations.
6. No paid creator rates, tipping, or new personal-data collection.

## Scope and verification

- Logged as GitHub issue #11: https://github.com/takatakca/isexy/issues/11
- No code or schema migration was added in this review because this requires a server-authoritative daily prompt, moderation/RLS design, bilingual UX and automated tests.
- The competitor’s claims above are limited to its public product page; no claims about its actual service quality or member counts are made.
