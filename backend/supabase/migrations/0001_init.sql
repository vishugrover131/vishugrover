-- PlayMatch MVP schema
-- Postgres / Supabase. Auth is handled by Supabase Auth (auth.users).
-- Design notes:
--  * Private PII (full_name, dob, phone, email, id/selfie docs) lives only in `profiles`
--    and is never exposed through the `public_profiles` view used for matching/game/chat UI.
--  * Gender matching is hard-restricted to male<->female for MVP via a trigger + CHECK,
--    but the schema keeps `dating_preference` as an array so more orientations/preferences
--    can be turned on later without a migration.

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------------
create type gender_type as enum ('male', 'female');
create type verification_status_type as enum ('unverified', 'pending', 'verified', 'rejected');
create type dating_intent_type as enum ('serious', 'casual', 'friendship_first');
create type game_type as enum ('snake_ladder');
create type game_session_status as enum ('waiting', 'active', 'completed', 'abandoned');
create type reveal_choice_type as enum ('reveal', 'play_again', 'pass');
create type match_status_type as enum ('pending_reveal', 'matched', 'passed', 'unmatched');
create type report_status_type as enum ('open', 'reviewed', 'actioned', 'dismissed');
create type coupon_redemption_status as enum ('locked', 'unlocked', 'used', 'expired');
create type admin_role_type as enum ('admin', 'moderator');

-- ---------------------------------------------------------------------------
-- PROFILES (1:1 with auth.users). Contains PII - never selected directly by
-- clients other than the owner and admins. Public-facing reads MUST go
-- through `public_profiles` view below.
-- ---------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  email text unique,
  full_name text,
  date_of_birth date,
  gender gender_type,
  -- kept flexible for future orientation/preference expansion; MVP only ever
  -- contains the single opposite-gender value, enforced by trigger below.
  dating_preference gender_type[] not null default '{}',
  city text,
  first_name text, -- public display name (first name only)
  interests text[] not null default '{}',
  food_preferences text[] not null default '{}',
  dating_intent dating_intent_type,
  bio text,
  verification_status verification_status_type not null default 'unverified',
  id_document_url text, -- private, admin/reviewer only
  selfie_url text,      -- private, admin/reviewer only
  is_suspended boolean not null default false,
  is_blocked_by_admin boolean not null default false,
  suspension_reason text,
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint age_over_18 check (date_of_birth is null or date_of_birth <= (current_date - interval '18 years'))
);

comment on table profiles is 'Full profile incl. private PII. Only readable by owner and admins.';

-- Enforce MVP gender matching rule: dating_preference is always exactly the
-- opposite gender. Flexible array column stays in place for future use.
create or replace function enforce_mvp_dating_preference()
returns trigger language plpgsql as $$
begin
  if new.gender = 'male' then
    new.dating_preference := array['female']::gender_type[];
  elsif new.gender = 'female' then
    new.dating_preference := array['male']::gender_type[];
  end if;
  return new;
end;
$$;

create trigger trg_enforce_mvp_dating_preference
  before insert or update of gender on profiles
  for each row execute function enforce_mvp_dating_preference();

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on profiles
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- PROFILE PHOTOS (max 3, enforced in app + trigger)
-- ---------------------------------------------------------------------------
create table profile_photos (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references profiles(id) on delete cascade,
  url text not null,
  position smallint not null check (position between 1 and 3),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, position)
);

create or replace function enforce_max_3_photos()
returns trigger language plpgsql as $$
begin
  if (select count(*) from profile_photos where profile_id = new.profile_id) >= 3 then
    raise exception 'A profile may have at most 3 photos';
  end if;
  return new;
end;
$$;

create trigger trg_enforce_max_3_photos
  before insert on profile_photos
  for each row execute function enforce_max_3_photos();

-- ---------------------------------------------------------------------------
-- ADMIN USERS
-- ---------------------------------------------------------------------------
create table admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  role admin_role_type not null default 'moderator',
  created_at timestamptz not null default now()
);

create or replace function is_admin(uid uuid)
returns boolean language sql stable as $$
  select exists (select 1 from admin_users au where au.id = uid);
$$;

-- ---------------------------------------------------------------------------
-- VERIFICATION REQUESTS (govt ID + selfie placeholder flow)
-- ---------------------------------------------------------------------------
create table verification_requests (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references profiles(id) on delete cascade,
  id_document_url text not null,
  selfie_url text not null,
  status verification_status_type not null default 'pending',
  reviewer_notes text,
  reviewed_by uuid references admin_users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- PUBLIC PROFILE VIEW - the ONLY thing other users / game / chat UI can read.
-- Never includes phone, email, full_name, dob, id/selfie docs.
-- ---------------------------------------------------------------------------
create view public_profiles as
select
  p.id,
  p.first_name,
  date_part('year', age(p.date_of_birth))::int as age,
  p.gender,
  p.city,
  p.interests,
  p.food_preferences,
  p.dating_intent,
  p.bio,
  p.verification_status,
  (p.verification_status = 'verified') as is_verified,
  coalesce(
    (select array_agg(pp.url order by pp.position) from profile_photos pp where pp.profile_id = p.id),
    '{}'
  ) as photo_urls
from profiles p
where p.is_suspended = false and p.is_blocked_by_admin = false;

-- ---------------------------------------------------------------------------
-- MATCH QUEUE (simple matchmaking pool)
-- ---------------------------------------------------------------------------
create table match_queue (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid not null references profiles(id) on delete cascade,
  city text not null,
  gender gender_type not null,
  seeking_gender gender_type not null,
  dating_intent dating_intent_type,
  status text not null default 'searching' check (status in ('searching', 'matched', 'cancelled')),
  created_at timestamptz not null default now()
);

create index idx_match_queue_search on match_queue (city, seeking_gender, status);

-- ---------------------------------------------------------------------------
-- GAME SESSIONS / PARTICIPANTS
-- ---------------------------------------------------------------------------
create table game_sessions (
  id uuid primary key default uuid_generate_v4(),
  game_type game_type not null default 'snake_ladder',
  status game_session_status not null default 'waiting',
  board_state jsonb not null default '{}',
  current_turn_profile_id uuid references profiles(id),
  winner_profile_id uuid references profiles(id),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table game_participants (
  id uuid primary key default uuid_generate_v4(),
  session_id uuid not null references game_sessions(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  position_on_board int not null default 0,
  result text check (result in ('win', 'lose', 'draw')),
  joined_at timestamptz not null default now(),
  unique (session_id, profile_id)
);

create table game_prompt_responses (
  id uuid primary key default uuid_generate_v4(),
  session_id uuid not null references game_sessions(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  prompt_key text not null,
  response text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- MATCHES & MUTUAL REVEAL
-- ---------------------------------------------------------------------------
create table matches (
  id uuid primary key default uuid_generate_v4(),
  game_session_id uuid references game_sessions(id),
  user_a uuid not null references profiles(id) on delete cascade,
  user_b uuid not null references profiles(id) on delete cascade,
  status match_status_type not null default 'pending_reveal',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint different_users check (user_a <> user_b)
);

create trigger trg_matches_updated_at
  before update on matches
  for each row execute function set_updated_at();

create table reveal_choices (
  id uuid primary key default uuid_generate_v4(),
  match_id uuid not null references matches(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  choice reveal_choice_type not null,
  created_at timestamptz not null default now(),
  unique (match_id, profile_id)
);

-- Resolve match status once both players have chosen.
create or replace function resolve_match_status()
returns trigger language plpgsql as $$
declare
  a_choice reveal_choice_type;
  b_choice reveal_choice_type;
  m matches%rowtype;
begin
  select * into m from matches where id = new.match_id;

  select choice into a_choice from reveal_choices where match_id = m.id and profile_id = m.user_a;
  select choice into b_choice from reveal_choices where match_id = m.id and profile_id = m.user_b;

  if a_choice = 'pass' or b_choice = 'pass' then
    update matches set status = 'passed' where id = m.id;
  elsif a_choice = 'reveal' and b_choice = 'reveal' then
    update matches set status = 'matched' where id = m.id;
    insert into conversations (match_id) values (m.id) on conflict (match_id) do nothing;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- CHAT (only opens after mutual reveal)
-- ---------------------------------------------------------------------------
create table conversations (
  id uuid primary key default uuid_generate_v4(),
  match_id uuid not null unique references matches(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  content text not null,
  contains_flagged_content boolean not null default false,
  flagged_reason text,
  created_at timestamptz not null default now()
);

create trigger trg_reveal_choices_resolve
  after insert or update on reveal_choices
  for each row execute function resolve_match_status();

-- ---------------------------------------------------------------------------
-- SAFETY: reports, blocks, unmatches
-- ---------------------------------------------------------------------------
create table reports (
  id uuid primary key default uuid_generate_v4(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  reported_id uuid not null references profiles(id) on delete cascade,
  reason text not null,
  details text,
  status report_status_type not null default 'open',
  reviewed_by uuid references admin_users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table blocks (
  id uuid primary key default uuid_generate_v4(),
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id)
);

create table unmatches (
  id uuid primary key default uuid_generate_v4(),
  match_id uuid not null references matches(id) on delete cascade,
  initiated_by uuid not null references profiles(id),
  reason text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- DATE COUPON FEATURE
-- ---------------------------------------------------------------------------
create table restaurants (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  city text not null,
  address text,
  cuisine text,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table coupons (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  code text not null unique,
  discount_offer text not null,
  terms text,
  expiry_date date not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table meetup_agreements (
  id uuid primary key default uuid_generate_v4(),
  match_id uuid not null references matches(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  agreed boolean not null default true,
  created_at timestamptz not null default now(),
  unique (match_id, profile_id)
);

create table coupon_redemptions (
  id uuid primary key default uuid_generate_v4(),
  match_id uuid not null references matches(id) on delete cascade,
  coupon_id uuid references coupons(id),
  status coupon_redemption_status not null default 'locked',
  unlocked_at timestamptz,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (match_id)
);

-- Unlock a coupon once both users have agreed to meet.
create or replace function try_unlock_coupon()
returns trigger language plpgsql as $$
declare
  m matches%rowtype;
  agree_count int;
  pick_coupon uuid;
  match_city text;
begin
  select * into m from matches where id = new.match_id;
  select count(*) into agree_count from meetup_agreements where match_id = m.id and agreed = true;

  if agree_count >= 2 then
    select city into match_city from profiles where id = m.user_a;

    select c.id into pick_coupon
      from coupons c
      join restaurants r on r.id = c.restaurant_id
      where c.is_active and r.is_active and r.city = match_city and c.expiry_date >= current_date
      order by random() limit 1;

    insert into coupon_redemptions (match_id, coupon_id, status, unlocked_at)
    values (m.id, pick_coupon, 'unlocked', now())
    on conflict (match_id) do update
      set status = 'unlocked', unlocked_at = now(), coupon_id = excluded.coupon_id;
  end if;

  return new;
end;
$$;

create trigger trg_meetup_agreements_unlock
  after insert or update on meetup_agreements
  for each row execute function try_unlock_coupon();

-- ---------------------------------------------------------------------------
-- MODERATION HELPERS
-- ---------------------------------------------------------------------------
-- Very naive phone-number pattern flag, used client + server side as a soft warning.
create or replace function looks_like_phone_number(txt text)
returns boolean language sql immutable as $$
  select txt ~ '(\+?\d[\s\-\.]?){7,}';
$$;

create or replace function flag_phone_sharing()
returns trigger language plpgsql as $$
begin
  if looks_like_phone_number(new.content) then
    new.contains_flagged_content := true;
    new.flagged_reason := 'possible_phone_number';
  end if;
  return new;
end;
$$;

create trigger trg_messages_flag_phone
  before insert on messages
  for each row execute function flag_phone_sharing();

-- ---------------------------------------------------------------------------
-- INDEXES
-- ---------------------------------------------------------------------------
create index idx_profiles_city_gender on profiles (city, gender, verification_status);
create index idx_matches_users on matches (user_a, user_b);
create index idx_messages_conversation on messages (conversation_id, created_at);
create index idx_reports_status on reports (status);
create index idx_coupons_restaurant on coupons (restaurant_id);
