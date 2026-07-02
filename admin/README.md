# PlayMatch Admin Dashboard

A React + TypeScript + Vite single-page app for PlayMatch admins/moderators.
It talks directly to Supabase (Postgres + Auth + Storage) — there is no
separate backend server. All data access relies on the RLS policies defined
in `../backend/supabase/migrations/0002_rls.sql`, which grant rows in
`admin_users` full read (and, for several tables, full write) access.

## Features

- **Dashboard** — aggregate stat tiles (total/verified users, pending
  verifications, open reports, active matches, coupons redeemed).
- **Users** — searchable/filterable table of all profiles with masked
  contact info (reveal toggle) and a detail page per user.
- **User detail** — full profile, photos, pending verification
  approve/reject, suspend/unsuspend with a reason, and reports filed against
  the user.
- **Verifications** — queue of pending `verification_requests` with signed
  preview URLs for ID document + selfie (bucket is private), approve/reject.
- **Reports** — all reports with reporter/reported names, mark
  reviewed/actioned (optionally suspending the reported user inline)/dismissed.
- **Blocks** — read-only visibility into user-to-user blocks.
- **Coupons** — CRUD for `restaurants` and `coupons`.
- **Redemptions** — `coupon_redemptions` joined with coupon/restaurant/couple
  names; mark a redemption as `used` to simulate a restaurant confirming it.

## Prerequisites

- Node.js 18+
- A Supabase project with the PlayMatch schema applied
  (`../backend/supabase/migrations/0001_init.sql`, `0002_rls.sql`,
  `0003_storage.sql`).

## Setup

```bash
cd admin
cp .env.example .env
# edit .env and fill in:
#   VITE_SUPABASE_URL=https://<your-project>.supabase.co
#   VITE_SUPABASE_ANON_KEY=<your anon/public key>
npm install
npm run dev
```

The dev server runs on http://localhost:5173.

## Bootstrapping the first admin user

There is no admin signup screen by design — admin accounts are provisioned
manually so that anyone with the app's public sign-up flow can never become
an admin. To create the first admin:

1. Create a user via Supabase Auth. Either:
   - In the Supabase Dashboard: **Authentication → Users → Add user**, set an
     email + password, or
   - Via the Supabase CLI / `supabase.auth.admin.createUser()` from a trusted
     script.
2. Copy that user's `id` (a UUID) from the Auth Users table.
3. In the Supabase SQL editor, insert a row into `admin_users`:

   ```sql
   insert into admin_users (id, role) values ('<user-uuid>', 'admin');
   ```

4. Sign in to this dashboard with that user's email/password. On login the
   app looks up `admin_users` for the signed-in `auth.uid()`; if no row is
   found it shows "This account is not an admin" and signs the user out
   immediately — it never leaves an unauthorized session active.

To add more admins/moderators later, repeat steps 1-3 (use `role =
'moderator'` for reduced-trust accounts if you later choose to split
permissions further; today both roles pass the same `is_admin()` check in
RLS).

## Building & deploying

```bash
npm run build
```

This produces a static `dist/` folder. Deploy it to any static host:

- **Vercel**: `vercel deploy` from the `admin/` directory (framework preset:
  Vite), or connect the repo and set the root directory to `admin/`.
- **Netlify**: set build command `npm run build`, publish directory `dist`,
  base directory `admin`.
- Any other static host (S3+CloudFront, Cloudflare Pages, GitHub Pages,
  nginx, etc.) works too — it's just static files.

Remember to set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build-time
environment variables on whichever host you use (Vite inlines them at build
time, they are not read at runtime).

## Notes on security

- The anon key is safe to ship in the client bundle — all access control is
  enforced by Postgres RLS policies keyed off `auth.uid()` and the
  `admin_users` table, not by anything in this app.
- `profiles.id_document_url` / `profiles.selfie_url` point to objects in the
  private `verification-docs` storage bucket. This app never renders them as
  plain public URLs — it always calls
  `supabase.storage.from('verification-docs').createSignedUrl(path, 600)` to
  get a short-lived (10 minute) signed URL, per the
  `verification_docs_owner_or_admin_read` storage policy.
- Masked phone/email in the Users table is a UI convenience only (the full
  values are already in the payload sent to the authenticated admin's
  browser per RLS) — click "Reveal" to view them in full when needed for
  moderation.

## Known gaps / follow-ups

- No pagination on list pages yet — fine for MVP data volumes, but Users,
  Reports, and Redemptions should get server-side pagination
  (`.range()`) once the dataset grows.
- No optimistic UI / toast system — actions show inline banners and refetch
  the current page's data after each mutation.
- No automated tests. `npm run lint` runs `tsc --noEmit` as a basic type
  safety check; there is no test runner configured.
- Coupon/restaurant image uploads are URL-only (paste an `image_url`); there
  is no direct file upload widget to Supabase Storage from this admin UI.
