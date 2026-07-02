-- Row Level Security policies for PlayMatch MVP
-- Principle: private PII on `profiles` is readable only by its owner and admins.
-- Everyone else must go through `public_profiles`, and only for verified,
-- non-suspended users. Matches/chat are readable only by the two participants.

alter table profiles enable row level security;
alter table profile_photos enable row level security;
alter table admin_users enable row level security;
alter table verification_requests enable row level security;
alter table match_queue enable row level security;
alter table game_sessions enable row level security;
alter table game_participants enable row level security;
alter table game_prompt_responses enable row level security;
alter table matches enable row level security;
alter table reveal_choices enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table reports enable row level security;
alter table blocks enable row level security;
alter table unmatches enable row level security;
alter table restaurants enable row level security;
alter table coupons enable row level security;
alter table meetup_agreements enable row level security;
alter table coupon_redemptions enable row level security;

-- ---------------------------------------------------------------------------
-- PROFILES
-- ---------------------------------------------------------------------------
create policy profiles_select_own_or_admin on profiles
  for select using (auth.uid() = id or is_admin(auth.uid()));

create policy profiles_insert_own on profiles
  for insert with check (auth.uid() = id);

create policy profiles_update_own_or_admin on profiles
  for update using (auth.uid() = id or is_admin(auth.uid()));

-- public_profiles is a view; grant select to authenticated role. The view's
-- own WHERE clause already excludes suspended/blocked users. Verification
-- gating for game/match eligibility is enforced in application logic +
-- match_queue policies below (only verified users may enter the queue).
grant select on public_profiles to authenticated;

-- ---------------------------------------------------------------------------
-- PHOTOS
-- ---------------------------------------------------------------------------
create policy photos_select_all_authenticated on profile_photos
  for select using (auth.role() = 'authenticated');

create policy photos_write_own on profile_photos
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

-- ---------------------------------------------------------------------------
-- ADMIN USERS
-- ---------------------------------------------------------------------------
create policy admin_users_select_admin_only on admin_users
  for select using (is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- VERIFICATION REQUESTS
-- ---------------------------------------------------------------------------
create policy verification_insert_own on verification_requests
  for insert with check (auth.uid() = profile_id);

create policy verification_select_own_or_admin on verification_requests
  for select using (auth.uid() = profile_id or is_admin(auth.uid()));

create policy verification_update_admin_only on verification_requests
  for update using (is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- MATCH QUEUE - only verified, non-suspended users may enter
-- ---------------------------------------------------------------------------
create policy match_queue_select_own_or_admin on match_queue
  for select using (auth.uid() = profile_id or is_admin(auth.uid()));

create policy match_queue_insert_verified_only on match_queue
  for insert with check (
    auth.uid() = profile_id
    and exists (
      select 1 from profiles p
      where p.id = auth.uid()
        and p.verification_status = 'verified'
        and p.is_suspended = false
        and p.is_blocked_by_admin = false
    )
  );

create policy match_queue_update_own on match_queue
  for update using (auth.uid() = profile_id);

create policy match_queue_delete_own on match_queue
  for delete using (auth.uid() = profile_id);

-- ---------------------------------------------------------------------------
-- GAME SESSIONS / PARTICIPANTS - visible only to participants + admin
-- ---------------------------------------------------------------------------
create policy game_sessions_select_participant on game_sessions
  for select using (
    is_admin(auth.uid()) or exists (
      select 1 from game_participants gp
      where gp.session_id = game_sessions.id and gp.profile_id = auth.uid()
    )
  );

create policy game_sessions_update_participant on game_sessions
  for update using (
    exists (
      select 1 from game_participants gp
      where gp.session_id = game_sessions.id and gp.profile_id = auth.uid()
    )
  );

create policy game_participants_select_participant on game_participants
  for select using (
    is_admin(auth.uid()) or profile_id = auth.uid() or exists (
      select 1 from game_participants gp2
      where gp2.session_id = game_participants.session_id and gp2.profile_id = auth.uid()
    )
  );

create policy game_participants_update_own on game_participants
  for update using (auth.uid() = profile_id);

create policy game_prompts_select_participant on game_prompt_responses
  for select using (
    exists (
      select 1 from game_participants gp
      where gp.session_id = game_prompt_responses.session_id and gp.profile_id = auth.uid()
    )
  );

create policy game_prompts_insert_own on game_prompt_responses
  for insert with check (auth.uid() = profile_id);

-- ---------------------------------------------------------------------------
-- MATCHES + REVEAL CHOICES - only the two matched users (and admin)
-- ---------------------------------------------------------------------------
create policy matches_select_participant on matches
  for select using (is_admin(auth.uid()) or auth.uid() in (user_a, user_b));

create policy reveal_choices_select_participant on reveal_choices
  for select using (
    is_admin(auth.uid()) or exists (
      select 1 from matches m where m.id = reveal_choices.match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

create policy reveal_choices_insert_own on reveal_choices
  for insert with check (
    auth.uid() = profile_id and exists (
      select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

-- ---------------------------------------------------------------------------
-- CHAT - only opens for the two participants of a matched conversation
-- ---------------------------------------------------------------------------
create policy conversations_select_participant on conversations
  for select using (
    is_admin(auth.uid()) or exists (
      select 1 from matches m
      where m.id = conversations.match_id and auth.uid() in (m.user_a, m.user_b) and m.status = 'matched'
    )
  );

create policy messages_select_participant on messages
  for select using (
    is_admin(auth.uid()) or exists (
      select 1 from conversations c
      join matches m on m.id = c.match_id
      where c.id = messages.conversation_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

create policy messages_insert_participant on messages
  for insert with check (
    auth.uid() = sender_id and exists (
      select 1 from conversations c
      join matches m on m.id = c.match_id
      where c.id = conversation_id and auth.uid() in (m.user_a, m.user_b)
        and m.status = 'matched' and c.is_active = true
    )
  );

-- ---------------------------------------------------------------------------
-- SAFETY: reports, blocks, unmatches
-- ---------------------------------------------------------------------------
create policy reports_insert_own on reports
  for insert with check (auth.uid() = reporter_id);

create policy reports_select_own_or_admin on reports
  for select using (auth.uid() = reporter_id or is_admin(auth.uid()));

create policy reports_update_admin_only on reports
  for update using (is_admin(auth.uid()));

create policy blocks_select_own on blocks
  for select using (auth.uid() = blocker_id or is_admin(auth.uid()));

create policy blocks_insert_own on blocks
  for insert with check (auth.uid() = blocker_id);

create policy blocks_delete_own on blocks
  for delete using (auth.uid() = blocker_id);

create policy unmatches_select_participant on unmatches
  for select using (
    is_admin(auth.uid()) or exists (
      select 1 from matches m where m.id = unmatches.match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

create policy unmatches_insert_participant on unmatches
  for insert with check (
    auth.uid() = initiated_by and exists (
      select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

-- ---------------------------------------------------------------------------
-- RESTAURANTS / COUPONS - public read, admin write
-- ---------------------------------------------------------------------------
create policy restaurants_select_all on restaurants
  for select using (true);

create policy restaurants_write_admin_only on restaurants
  for all using (is_admin(auth.uid())) with check (is_admin(auth.uid()));

create policy coupons_select_all on coupons
  for select using (true);

create policy coupons_write_admin_only on coupons
  for all using (is_admin(auth.uid())) with check (is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- MEETUP AGREEMENTS / COUPON REDEMPTIONS
-- ---------------------------------------------------------------------------
create policy meetup_agreements_select_participant on meetup_agreements
  for select using (
    is_admin(auth.uid()) or exists (
      select 1 from matches m where m.id = meetup_agreements.match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

create policy meetup_agreements_insert_own on meetup_agreements
  for insert with check (
    auth.uid() = profile_id and exists (
      select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b) and m.status = 'matched'
    )
  );

create policy coupon_redemptions_select_participant on coupon_redemptions
  for select using (
    is_admin(auth.uid()) or exists (
      select 1 from matches m where m.id = coupon_redemptions.match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

create policy coupon_redemptions_update_admin_only on coupon_redemptions
  for update using (is_admin(auth.uid()));
