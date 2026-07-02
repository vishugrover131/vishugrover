# PlayMatch

**Play first. Chat after.**

PlayMatch is an MVP dating app where two identity-verified users play a
quick, low-stakes game together before they can see each other's full
profile or start chatting. The goal is to cut down on fake profiles,
awkward cold-open messages, and shallow swiping — access to someone's
profile is unlocked by **mutual consent after the game**, never by winning.

## Repo layout

```
playmatch/
├── mobile/    Expo (React Native + TypeScript) app — Android & iOS
├── admin/     React + Vite admin web dashboard for moderation & config
├── backend/   Supabase: Postgres schema, RLS policies, seed data, Edge Functions
└── docs/      Setup, deployment, testing, and architecture docs
```

## Core flow

1. **Verify** — phone/email OTP login, profile setup, government-ID +
   selfie verification placeholder. Only verified, 18+ users can proceed.
2. **Play** — matched by city + opposite-gender + dating intent, two users
   play a short Snake & Ladders-style dice race, seeing only limited profile
   hints (first name, age, city, verified badge, one photo).
3. **Reveal** — after the game, both players independently choose *Reveal*,
   *Play Again*, or *Pass*. Chat and full profile only unlock if **both**
   choose Reveal.
4. **Chat** — one-to-one, with report/block/unmatch built in and a safety
   reminder shown up front. Messages that look like a phone number are
   flagged.
5. **Meet (optional)** — once both users agree to meet, a restaurant coupon
   unlocks from seeded mock restaurant data.

See `docs/ARCHITECTURE.md` for the full data model and flow diagrams.

## Quick start

```bash
# 1. Backend
cd backend && supabase start && supabase db reset

# 2. Mobile app
cd ../mobile && cp .env.example .env   # fill in Supabase URL/anon key
npm install && npx expo start

# 3. Admin panel
cd ../admin && cp .env.example .env    # fill in Supabase URL/anon key
npm install && npm run dev
```

Full instructions, including creating the first admin user and configuring
real SMS OTP: **`docs/SETUP.md`**.

## Deployment

Android/iOS builds via EAS, Supabase project deployment, and admin panel
static hosting: **`docs/DEPLOYMENT.md`**.

## Testing

Manual end-to-end test script and RLS/security spot-checks: **`docs/TESTING.md`**.

## MVP scope & rules

- One game only for MVP (Snake & Ladders-style dice race) — architecture
  supports adding more later (`docs/ARCHITECTURE.md#scaling-to-more-games-later`).
- Unverified users cannot enter game rooms, match, chat, or unlock coupons —
  enforced at the database (RLS) level, not just in the app.
- Gender matching is male↔female only for this MVP; the schema stores
  `dating_preference` as an array so other preferences can be enabled later
  without a migration.
- Sensitive PII (phone, email, full legal name, ID/selfie documents) is
  never exposed to other users — only to the owner and admins, via a strict
  `profiles` (private) vs `public_profiles` (view, safe-to-share) split.

## Tech stack

Mobile: Expo / React Native / TypeScript · Backend: Supabase (Postgres,
Auth, Storage, Realtime, Edge Functions) · Admin: React + Vite · Push:
Firebase Cloud Messaging.
