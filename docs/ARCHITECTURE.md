# PlayMatch — Architecture

## Overview

PlayMatch is a dating app where two verified users play a short game together
before they can see each other's full profile or chat. The core idea: replace
swiping and cold-open DMs with a low-stakes shared activity, and gate identity
reveal behind **mutual consent**, not "winning."

```
┌────────────────────┐        ┌─────────────────────┐        ┌──────────────────────┐
│   Mobile app        │        │   Supabase backend   │        │   Admin panel (web)  │
│  Expo / React Native│◄──────►│  Postgres + Auth +   │◄──────►│  React + Vite (SPA)  │
│  (Android & iOS)     │        │  Storage + Realtime  │        │  moderation & config │
└────────────────────┘        │  + Edge Functions     │        └──────────────────────┘
                                └─────────────────────┘
```

- **Mobile app** (`/mobile`): the only surface end users touch. Talks directly to
  Supabase via the JS client (Auth, Postgres via RLS-protected tables/views,
  Storage, Realtime, Edge Functions).
- **Backend** (`/backend/supabase`): SQL migrations (schema + Row Level Security),
  seed data (mock restaurants/coupons), and two Edge Functions
  (`match-users`, `submit-verification`).
- **Admin panel** (`/admin`): a separate SPA for internal staff only. Authenticates
  via normal Supabase email/password auth; a user must additionally have a row in
  `admin_users` to pass RLS and see anything.

There is no custom backend server — Postgres Row Level Security is the
authorization layer for every table. This keeps the MVP deployable with just
a Supabase project (or self-hosted Supabase) plus two static/mobile clients.

## Data model (see `backend/supabase/migrations/0001_init.sql` for the source of truth)

- `profiles` — one row per user, 1:1 with `auth.users`. Holds **all PII**
  (full name, DOB, phone, email, ID/selfie storage paths). Only the owner and
  admins can read this table directly.
- `public_profiles` — a Postgres VIEW over `profiles` that exposes only the
  non-sensitive, "public-safe" fields (first name, age, city, interests, food
  preferences, dating intent, bio, verification badge, photo URLs). This is
  the *only* thing other users, the game screen, and the chat screen are
  allowed to query.
- `profile_photos` — up to 3 photos per profile (DB-enforced).
- `verification_requests` / `profiles.verification_status` — the
  verification pipeline. MVP does not integrate a real KYC vendor; an admin
  manually approves/rejects in the admin panel.
- `match_queue`, `game_sessions`, `game_participants`,
  `game_prompt_responses` — matchmaking + the Snake & Ladders mini-game.
- `matches`, `reveal_choices` — the mutual reveal system. A trigger resolves
  `matches.status` once both players have submitted a choice.
- `conversations`, `messages` — chat, only reachable once `matches.status =
  'matched'`. A trigger flags messages that look like a phone number.
- `reports`, `blocks`, `unmatches` — safety tooling.
- `restaurants`, `coupons`, `meetup_agreements`, `coupon_redemptions` — the
  date coupon feature. A trigger unlocks a coupon once both users in a match
  have agreed to meet.
- `admin_users` — internal staff, checked by the `is_admin()` SQL function
  used throughout the RLS policies.

## Why gender matching is "hardcoded" but not really

MVP product rule: male users only match with female users and vice versa.
Rather than special-casing this in every query, `profiles.dating_preference`
is a `gender_type[]` column (array, for future flexibility) that a trigger
(`enforce_mvp_dating_preference`) always overwrites to the single opposite
value whenever `gender` is set. Application code never needs to compute this
itself; the matchmaking Edge Function just reads it. When the product wants
to support more orientations/preferences later, the trigger can be relaxed
and the app can expose a real preference picker — no schema migration needed.

## Matching + game + reveal flow

1. Verified user taps "Find a Match" → app calls the `match-users` Edge
   Function.
2. The function puts the caller in `match_queue`, looks for a compatible
   waiting partner (same city, opposite gender, mutual seeking), and if found
   creates a `game_sessions` row + two `game_participants` rows.
3. Both clients subscribe (Supabase Realtime) to the session row and play a
   turn-based Snake & Ladders dice race, seeing only the opponent's
   `public_profiles` fields.
4. On game completion, the app creates a `matches` row (if not already
   present) linking the two `profiles.id`s and the `game_sessions.id`.
5. Each player independently submits a `reveal_choices` row: `reveal`, `play
   again`, or `pass`. A DB trigger resolves the match:
   - both `reveal` → `matches.status = 'matched'` and a `conversations` row
     is auto-created,
   - either `pass` → `matches.status = 'passed'` (soft, private — the other
     person is never told which choice caused it).
6. Chat only becomes queryable once `matches.status = 'matched'` (enforced by
   RLS on `conversations`/`messages`, not just app logic).

## Coupon unlock flow

1. After chatting, either user can tap "Plan a Safe Meetup," which inserts a
   `meetup_agreements` row for themselves.
2. Once both users in the match have agreed, a DB trigger
   (`try_unlock_coupon`) auto-selects an active coupon for a restaurant in
   their shared city and creates/updates a `coupon_redemptions` row with
   `status = 'unlocked'`.
3. The admin panel can later mark a redemption `used` once the restaurant
   confirms it, and manages the underlying `restaurants`/`coupons` data.

## Security model

- **RLS everywhere.** Every table has `ENABLE ROW LEVEL SECURITY`; policies
  live in `0002_rls.sql`. The anon/public Postgres role has no default
  access — access is granted per policy, scoped to `auth.uid()` or
  `is_admin(auth.uid())`.
- **PII isolation.** `profiles` (PII) vs `public_profiles` (safe view) is the
  main boundary. The mobile app is written to only ever query
  `public_profiles` for anyone other than the signed-in user.
  Government-ID/selfie files live in a **private** Storage bucket
  (`verification-docs`); profile photos live in a public bucket
  (`profile-photos`) since those are meant to be seen once verified.
- **Verification gate.** `match_queue` inserts are blocked at the RLS layer
  for any profile whose `verification_status <> 'verified'` — this can't be
  bypassed by a modified client.
- **Consent gate.** Chat tables' RLS policies check `matches.status =
  'matched'`, so even a client bug can't open a conversation without mutual
  reveal.

## Tech stack

| Layer | Choice |
|---|---|
| Mobile | Expo (React Native) + TypeScript, expo-router |
| Backend | Supabase (Postgres, Auth, Storage, Realtime, Edge Functions) |
| Admin panel | React + Vite + TypeScript SPA |
| Push notifications | Firebase Cloud Messaging (wired via Expo notifications; see `docs/SETUP.md`) |

## Scaling to more games later

`game_sessions.game_type` is an enum (`snake_ladder` today); adding a new
game means: (1) add an enum value + any game-specific JSON shape inside
`board_state`, (2) add a new client-side game module next to
`mobile/src/game/snakeLadder.ts` implementing the same
session/turn/prompt contract, (3) let the lobby offer a game picker. No
schema changes are needed for matching, reveal, chat, or coupons — those are
all game-agnostic and keyed off `game_sessions.id` / `matches.id`.
