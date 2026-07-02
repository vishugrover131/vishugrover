# PlayMatch — Mobile App

A real, testable MVP dating app where two verified users play a quick
Snake & Ladders style game together before they can chat. Built with Expo
SDK 51 + React Native + TypeScript + expo-router, backed by Supabase.

This app is a **consumer only** of the existing Supabase backend at
`../backend/supabase` (migrations `0001_init.sql`, `0002_rls.sql`,
`0003_storage.sql`, and the `match-users` / `submit-verification` edge
functions). Nothing in this repo modifies that backend.

## Requirements

- Node.js 18+
- npm (or yarn/pnpm, adjust commands accordingly)
- Expo Go app on a physical device, or an iOS/Android simulator, for local dev
- A running Supabase project with the migrations in `../backend/supabase/migrations`
  applied, and the `match-users` / `submit-verification` edge functions deployed

## Getting started

```bash
cd mobile
npm install                 # installs dependencies (requires network access)
cp .env.example .env        # then fill in your Supabase project URL + anon key
npx expo start               # starts the Metro dev server / Expo Go QR code
```

Environment variables (`.env`, read via `process.env.EXPO_PUBLIC_*`):

```
EXPO_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
```

> If `npm install` fails because of network restrictions in your environment,
> that's expected in some sandboxes — the `package.json` versions are pinned
> to Expo SDK 51-compatible releases so the project installs cleanly once you
> have network access. You can also run `npx expo install --fix` afterwards
> to let Expo align exact patch versions for your SDK.

## Running on a device / simulator

```bash
npx expo start --ios       # opens iOS simulator (macOS only)
npx expo start --android   # opens Android emulator
npx expo start --web       # runs in a browser (limited - camera/OTP flows are mobile-first)
```

Scan the QR code with the Expo Go app (iOS/Android) for the fastest local
loop, or press `i` / `a` in the terminal once a simulator/emulator is running.

## Building with EAS (for real device installs / store submission)

1. Install the EAS CLI: `npm install -g eas-cli`
2. Log in: `eas login`
3. Configure the project: `eas build:configure` (creates `eas.json`)
4. Build:
   - `eas build --platform android --profile preview` (APK for quick testing)
   - `eas build --platform ios --profile preview` (requires an Apple developer account for device builds)
5. Submit to stores once ready: `eas submit --platform android` / `--platform ios`

Bundle identifiers are already set in `app.json`:
`com.playmatch.app` for both iOS (`bundleIdentifier`) and Android (`package`).

## Project structure

```
mobile/
  app/                       expo-router file-based routes
    _layout.tsx               root layout, bootstraps Supabase session
    index.tsx                 splash / routing gate
    (auth)/                   login + OTP verification
    (onboarding)/              profile setup, ID verification, pending/rejected states
    (app)/                    verified-only app shell
      (tabs)/                  Lobby / Safety Tips / My Profile tab bar
      match-found.tsx
      game/[sessionId]/         game screen + post-game reveal
      profile/limited/[profileId].tsx
      profile/full/[matchId].tsx
      chat/[matchId].tsx
      coupon/[matchId].tsx
      report/[profileId].tsx
  src/
    theme/                    design tokens (colors, spacing, radii, type scale)
    components/                shared UI (Button, Card, Chip, VerifiedBadge, PhotoUpload, ...)
    services/
      supabase.ts               Supabase client (AsyncStorage session persistence)
      api.ts                    typed wrapper around every Supabase call the app makes
    store/                     zustand stores (auth/session, active game)
    game/snakeLadder.ts         pure, unit-testable Snake & Ladders board logic
    types/database.ts           hand-written TS types mirroring the SQL schema
    constants/options.ts        fixed chip-select lists (interests, food prefs, etc.)
  assets/                     placeholder icon/splash PNGs (replace before shipping)
```

## Key product rules enforced in the UI

- Unverified/pending/rejected users are always redirected to the verification
  flow before they can reach the lobby, game, or chat (`app/(app)/_layout.tsx`).
- Any user other than yourself is only ever fetched from the `public_profiles`
  view (`src/services/api.ts` → `getPublicProfile`) — phone/email/full legal
  name/date of birth/ID docs are never requested for anyone but the signed-in
  user's own Settings screen.
- Chat only opens when `matches.status === 'matched'` (mutual reveal already
  happened) — enforced both by RLS on the backend and by a client-side check
  in `app/(app)/chat/[matchId].tsx`.
- Winning the game never grants profile access by itself; access is always
  gated by the Reveal step in `app/(app)/game/[sessionId]/reveal.tsx`.

## Known gaps / simplifications (MVP scope)

- **"Play Again" is simplified**: choosing it just requeues you into the
  general matchmaking pool via the lobby flow rather than re-pairing the
  exact same opponent (see the comment in `reveal.tsx`). A true rematch would
  need extra backend bookkeeping that's out of scope here.
- **`matches` INSERT policy**: per the product spec, the client inserts a
  `matches` row once a game completes. The current `0002_rls.sql` only
  defines a SELECT policy for `matches` (`matches_select_participant`) — no
  INSERT policy for authenticated users. This is flagged with a comment in
  `app/(app)/game/[sessionId]/reveal.tsx`; fixing it requires a backend
  migration, which is out of scope for this mobile-only task.
- **Unmatch/Block don't flip `conversations.is_active` from the client**
  (RLS doesn't grant that), per the spec's own guidance — the app just stops
  rendering the chat locally and navigates away, which is sufficient for MVP.
- Camera/selfie capture and ID upload use `expo-image-picker` for both
  (no separate `expo-document-picker` flow was needed since IDs are treated
  as photos in this MVP, matching the "simulated" verification copy).
- No automated test runner is wired up; `src/game/snakeLadder.ts` is written
  as pure, dependency-free functions specifically so it's easy to unit test
  with any runner (Jest, etc.) if one is added later.
- Placeholder `assets/*.png` are flat-color 512×512 PNGs, not real brand
  artwork — replace before shipping.
