# PlayMatch — Deployment Guide

## Backend (Supabase)

1. Create a project at [supabase.com](https://supabase.com) (or self-host).
2. `cd backend && supabase link --project-ref <your-project-ref>`
3. `supabase db push` — applies all migrations in
   `backend/supabase/migrations/` to the hosted database.
4. Run `backend/supabase/seed.sql` once via the Studio SQL editor (or
   `supabase db execute --file supabase/seed.sql`) to load mock restaurants
   and coupons.
5. `supabase functions deploy match-users` and
   `supabase functions deploy submit-verification`.
6. In the Supabase dashboard: Authentication → Providers, enable Phone (and
   configure a real SMS provider — Twilio/MessageBird/Vonage) and Email.
7. Storage buckets (`profile-photos`, `verification-docs`) and their
   policies are created by migration `0003_storage.sql` — verify both exist
   under Storage in the dashboard.
8. Create the first admin user (see `docs/SETUP.md`).

Rotate/protect the `service_role` key — it's only ever needed inside Edge
Function environment variables (Supabase sets this automatically) and should
never be embedded in the mobile app or admin panel bundles.

## Mobile app — Android build (EAS)

```bash
cd mobile
npm install -g eas-cli   # if not already installed
eas login
eas build:configure
```

Set production env vars for EAS (either in `eas.json` under each build
profile's `env`, or as EAS secrets):

```bash
eas secret:create --name EXPO_PUBLIC_SUPABASE_URL --value https://<project-ref>.supabase.co
eas secret:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-key>
```

Build:

```bash
eas build --platform android --profile preview   # installable APK for testing
eas build --platform android --profile production # AAB for Play Store
```

Play Store submission: `eas submit --platform android` (requires a Google
Play service account JSON — see Expo's docs) or upload the AAB manually in
the Play Console.

## Mobile app — iOS build (EAS)

```bash
eas build --platform ios --profile preview    # for TestFlight / internal testing
eas build --platform ios --profile production
```

Requires an Apple Developer account. EAS will walk you through
provisioning-profile/certificate generation interactively
(`eas build` handles credentials management, or run
`eas credentials` to manage them explicitly). Submit with:

```bash
eas submit --platform ios
```

## Push notifications (Firebase Cloud Messaging)

1. Create a Firebase project, add Android + iOS apps with bundle IDs
   matching `mobile/app.json` (`com.playmatch.app`).
2. Download `google-services.json` (Android) and `GoogleService-Info.plist`
   (iOS), place them in `mobile/` and reference them in `app.json` under
   `android.googleServicesFile` / `ios.googleServicesFile`.
3. Add the `expo-notifications` + FCM config per [Expo's push notification
   setup guide](https://docs.expo.dev/push-notifications/fcm-credentials/)
   (upload the FCM server key/service account to EAS credentials).
4. This MVP does not yet send notifications from the backend — wiring a
   Supabase Edge Function (e.g. triggered on new `messages` rows via a
   Database Webhook) to call the Expo Push API is the natural next step and
   is called out in `docs/ARCHITECTURE.md` as future work.

## Admin panel — web deployment

The admin panel is a static SPA (Vite build output).

```bash
cd admin
npm install
npm run build     # outputs to admin/dist
```

Deploy `admin/dist` to any static host:

- **Vercel**: `vercel --prod` (set `VITE_SUPABASE_URL` /
  `VITE_SUPABASE_ANON_KEY` as project env vars in the Vercel dashboard)
- **Netlify**: drag-and-drop `dist/` or connect the repo, set the same env
  vars, build command `npm run build`, publish directory `dist`

Because authorization is enforced by Postgres RLS + the `admin_users` table
(not by anything in the frontend bundle), it's safe to deploy this as a
public static site — just restrict who you actually add to `admin_users`.
Optionally put it behind an additional layer (VPN, host-level basic auth) for
defense in depth.

## Environments

For a real rollout, keep separate Supabase projects for `staging` and
`production`, and separate EAS build profiles (`eas.json` already supports
per-profile env vars) so mobile builds and the admin panel can point at the
right backend per environment.
