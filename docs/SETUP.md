# PlayMatch — Setup Guide

This covers getting the whole stack (backend, mobile app, admin panel)
running locally for development/testing.

## Prerequisites

- Node.js 18+ and npm
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm i -g supabase`)
- Docker (required by `supabase start` for local Postgres/Studio)
- Expo CLI (comes via `npx expo`, no global install needed)
- An Expo account + [EAS CLI](https://docs.expo.dev/eas/) if you want to
  produce installable Android/iOS builds (see `docs/DEPLOYMENT.md`)
- iOS: a Mac with Xcode (only needed for iOS simulator/builds); Android: any
  OS with Android Studio / an emulator, or a physical device with Expo Go

## 1. Backend (Supabase)

```bash
cd backend
supabase init          # if not already initialized (config.toml is already provided)
supabase start          # boots local Postgres, Auth, Storage, Studio, Realtime
supabase db reset       # applies migrations in supabase/migrations/*.sql, then seed.sql
```

`supabase start` prints local URLs and keys, e.g.:

```
API URL: http://localhost:54321
anon key: eyJ...
service_role key: eyJ...
Studio URL: http://localhost:54323
```

Keep these handy — you'll paste the API URL + anon key into both the mobile
app's and admin panel's `.env` files.

### Deploying Edge Functions (local or to a hosted Supabase project)

```bash
cd backend
supabase functions deploy match-users
supabase functions deploy submit-verification
```

For a hosted project, first `supabase link --project-ref <your-project-ref>`
and run `supabase db push` to apply migrations instead of `db reset`.

### Configuring real SMS OTP (production)

The local/dev config (`backend/supabase/config.toml`) leaves SMS provider
config commented out — local Supabase will print OTP codes to the CLI logs
instead of sending real texts, which is fine for testing. For a real device
test or production, configure a provider (Twilio/MessageBird/Vonage) under
`[auth.sms]` in `config.toml` (or the hosted project's Auth settings in the
Supabase dashboard) with real credentials, then redeploy.

### Creating the first admin user

The admin panel requires a normal Supabase Auth user that also has a row in
`admin_users`. Easiest path via Supabase Studio (`http://localhost:54323`
locally, or your hosted project's dashboard):

1. Authentication → Users → Add User → create an email/password user.
2. Table Editor → `admin_users` → Insert row → `id` = the new user's UUID,
   `role` = `admin`.

Or via SQL (Studio → SQL Editor):

```sql
insert into admin_users (id, role)
values ('<the-auth-user-uuid>', 'admin');
```

## 2. Mobile app

```bash
cd mobile
cp .env.example .env
# edit .env:
#   EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321   (or your hosted project URL)
#   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key from supabase start output>
npm install
npx expo start
```

- Press `a` for Android emulator, `i` for iOS simulator (Mac only), or scan
  the QR code with the Expo Go app on a physical device.
- Note: a physical device can't reach `localhost` — either use `supabase
  start --network` / an ngrok tunnel for the API URL, or point `.env` at a
  hosted Supabase project for device testing.

## 3. Admin panel

```bash
cd admin
cp .env.example .env
# edit .env:
#   VITE_SUPABASE_URL=http://localhost:54321
#   VITE_SUPABASE_ANON_KEY=<anon key>
npm install
npm run dev
```

Open the printed local URL, sign in with the admin email/password you
created above.

## Environment variable reference

| Variable | Used by | Notes |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | mobile | must be prefixed `EXPO_PUBLIC_` to be readable client-side |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | mobile | anon/public key only — never ship the service_role key in the app |
| `VITE_SUPABASE_URL` | admin | |
| `VITE_SUPABASE_ANON_KEY` | admin | anon key; admin privileges come from the `admin_users` row + RLS, not a special key |

The `service_role` key is only used server-side, inside the two Edge
Functions (Supabase injects it automatically as `SUPABASE_SERVICE_ROLE_KEY`
in the function runtime — you do not need to set it manually).

## Troubleshooting

- **"Only verified users can enter game rooms" / empty lobby** — expected
  until a profile's `verification_status` is set to `verified` by an admin
  (or manually in Studio for local testing).
- **OTP not arriving on a real phone** — local dev has no SMS provider
  configured by default; check the `supabase start` terminal logs for the
  code, or configure a real provider (see above).
- **Admin panel says "not an admin"** — you're logged into Supabase Auth but
  have no `admin_users` row; add one as shown above.
