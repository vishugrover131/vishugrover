# PlayMatch — Testing Guide

This is an MVP; testing is primarily manual end-to-end flow verification
plus the DB-level constraints that make certain bugs impossible. Follow
`docs/SETUP.md` to get the backend, mobile app, and admin panel running
locally before starting.

## Test accounts

You need at least two verified users of opposite gender in the same city to
exercise matching. Fastest way locally:

1. Sign up two phone numbers (local Supabase logs the OTP to the CLI instead
   of sending a real SMS — copy it from the terminal).
2. Complete profile setup for both: same `city`, one `gender = male`, one
   `gender = female`.
3. Submit the identity verification placeholder flow for both (any test
   image works — it's a placeholder, not real KYC).
4. In Supabase Studio (or the admin panel's Verifications page), approve
   both requests so `profiles.verification_status = 'verified'`.

## End-to-end manual test script

Run through this checklist with two devices/simulators (or two Expo Go
instances) signed in as your two test users:

1. **Auth** — phone OTP login succeeds; email OTP login succeeds as an
   alternate path.
2. **Verification gate** — before approval, confirm the app shows "pending"
   and does *not* allow entering the lobby/game. Reject one user's
   verification via the admin panel and confirm the app surfaces the
   rejection with a resubmit option.
3. **Profile setup** — DOB under 18 is rejected client-side; confirm the DB
   also rejects it directly (try inserting a `profiles` row with a DOB less
   than 18 years ago via SQL — the `age_over_18` CHECK constraint should
   raise an error).
4. **Matching** — both verified users tap "Find a Match"; confirm a
   `game_sessions` row appears with both as `game_participants`, and both
   clients land on the game screen showing only the *limited* profile of the
   opponent (first name, age, city, verified badge, one photo — never full
   name/phone/email).
5. **Game** — play the dice race to completion on both devices; confirm
   turn-taking is enforced (the client whose turn it isn't cannot roll), a
   winner is recorded, and landing on a prompt tile shows the canned prompt
   options on both sides.
6. **Reveal** — after the game, have one user tap "Pass" and the other
   "Reveal": confirm `matches.status` becomes `passed`, neither client shows
   a chat option, and the passing choice is not disclosed to the other user.
   Repeat with both choosing "Reveal": confirm `matches.status` becomes
   `matched` and a `conversations` row is created automatically.
7. **Chat gating** — confirm chat only becomes reachable after mutual
   reveal, not before (try navigating directly to the chat route before both
   have revealed — RLS should block the read/write, not just app
   navigation).
8. **Phone-number detection** — send a message containing a phone number
   pattern (e.g. "call me at 9876543210"); confirm the client shows a
   warning and/or the message is stored with `contains_flagged_content =
   true`.
9. **Report / Block / Unmatch** — exercise all three from the chat screen;
   confirm rows land in `reports` / `blocks` / `unmatches`, and that a
   blocked user's profile can no longer be matched with again in a fresh
   `match-users` call (verify manually via SQL for MVP, since app-side
   re-filtering by blocks is a good candidate for a follow-up test once
   implemented).
10. **Coupon unlock** — from the chat screen, have one user tap "Plan a Safe
    Meetup"; confirm nothing unlocks yet. Have the second user also agree;
    confirm a `coupon_redemptions` row is created with `status = 'unlocked'`
    and the coupon screen shows a real restaurant/coupon from the seeded
    mock data for their shared city.
11. **Admin panel** — log in as the bootstrap admin; confirm Users,
    Verifications, Reports, Blocks, Redemptions, and Restaurant/Coupon CRUD
    pages all load and their actions (approve/reject, suspend, mark
    reviewed, mark redemption used, create/edit restaurant/coupon) write
    back correctly. Confirm a non-admin Supabase user cannot see any of this
    data (log in with a regular test user's credentials — pages should be
    empty/blocked).

## RLS / security spot-checks

These are worth running directly against Postgres (Studio SQL editor, or
`psql`) to confirm the database — not just the app — enforces the rules:

- As an authenticated non-admin user (`set role authenticated; set
  request.jwt.claim.sub = '<uid>';` pattern, or via `supabase db` testing
  helpers), attempt `select full_name from profiles where id <>
  '<own-uid>'` — should return zero rows.
- Attempt to `insert into match_queue` as a user whose
  `verification_status <> 'verified'` — should fail the RLS policy.
  Attempt to `insert into messages` for a conversation whose match isn't
  `matched` — should fail.
- Confirm `public_profiles` never exposes `phone`, `email`, `full_name`,
  `date_of_birth`, `id_document_url`, or `selfie_url` (they're simply not
  columns in the view — `select * from public_profiles limit 1` and eyeball
  the column list).

## Automated tests (suggested next step)

The MVP ships without an automated test suite to keep scope tight, but the
codebase is structured to make adding one straightforward:

- `mobile/src/game/snakeLadder.ts` is pure logic (no React/Supabase
  dependencies) — a natural target for unit tests (Jest) covering dice
  rolls, snake/ladder tile resolution, and win detection.
- Backend RLS policies are natural targets for
  [pgTAP](https://supabase.com/docs/guides/database/extensions/pgtap) tests
  run against a local `supabase start` instance.
- Admin panel pages are plain React components and can be covered with
  React Testing Library once the team decides on a component test strategy.
