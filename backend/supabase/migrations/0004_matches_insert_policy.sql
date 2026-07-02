-- Fixes a gap found during mobile app integration: `matches` had a SELECT
-- policy but no INSERT policy, so clients could never actually create the
-- match row the reveal flow depends on. Also adds a uniqueness constraint
-- so two clients racing to create the row for the same game session can't
-- produce duplicate matches (the app treats a unique-violation as "someone
-- else already created it" and re-fetches).

alter table matches
  add constraint matches_game_session_unique unique (game_session_id);

create policy matches_insert_participant on matches
  for insert with check (
    auth.uid() in (user_a, user_b)
    and user_a <> user_b
    and exists (
      select 1 from game_sessions gs
      where gs.id = game_session_id and gs.status = 'completed'
    )
    and exists (
      select 1 from game_participants gp
      where gp.session_id = game_session_id and gp.profile_id = user_a
    )
    and exists (
      select 1 from game_participants gp
      where gp.session_id = game_session_id and gp.profile_id = user_b
    )
  );
