// Supabase Edge Function: match-users
//
// Called by the mobile app when a verified user wants to find a game
// opponent. Looks at `match_queue` for a compatible waiting user in the
// same city, enforces the MVP male<->female matching rule, creates a
// `game_sessions` row + two `game_participants` rows, and returns the
// session id so both clients can subscribe to it via Realtime.
//
// Deploy: supabase functions deploy match-users
// Invoke:  POST /functions/v1/match-users  { "profileId": "<uuid>" }

import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    // Service-role client for the parts of the matching write-path that
    // touch other users' rows (RLS otherwise scopes match_queue writes to
    // the caller only).
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userRes?.user) {
      return json({ error: "Not authenticated" }, 401);
    }
    const profileId = userRes.user.id;

    const { data: profile, error: profileErr } = await admin
      .from("profiles")
      .select("id, city, gender, dating_intent, verification_status, is_suspended, is_blocked_by_admin")
      .eq("id", profileId)
      .single();

    if (profileErr || !profile) return json({ error: "Profile not found" }, 404);
    if (profile.verification_status !== "verified") {
      return json({ error: "Only verified users can enter game rooms" }, 403);
    }
    if (profile.is_suspended || profile.is_blocked_by_admin) {
      return json({ error: "Account restricted" }, 403);
    }
    if (profile.gender !== "male" && profile.gender !== "female") {
      return json({ error: "Profile gender must be set" }, 400);
    }

    const seekingGender = profile.gender === "male" ? "female" : "male";

    // Upsert self into the queue.
    await admin.from("match_queue").delete().eq("profile_id", profileId);
    await admin.from("match_queue").insert({
      profile_id: profileId,
      city: profile.city,
      gender: profile.gender,
      seeking_gender: seekingGender,
      dating_intent: profile.dating_intent,
      status: "searching",
    });

    // Look for a compatible waiting partner: opposite gender, same city,
    // mutually seeking each other's gender. Same dating_intent preferred
    // but not required for MVP (soft match).
    const { data: candidates } = await admin
      .from("match_queue")
      .select("id, profile_id, dating_intent")
      .eq("status", "searching")
      .eq("city", profile.city)
      .eq("gender", seekingGender)
      .eq("seeking_gender", profile.gender)
      .neq("profile_id", profileId)
      .order("created_at", { ascending: true })
      .limit(5);

    const partner =
      candidates?.find((c) => c.dating_intent === profile.dating_intent) ??
      candidates?.[0];

    if (!partner) {
      return json({ status: "waiting", message: "Searching for a match..." });
    }

    // Create the game session + participants, then clear both from the queue.
    const { data: session, error: sessionErr } = await admin
      .from("game_sessions")
      .insert({ game_type: "snake_ladder", status: "active", current_turn_profile_id: profileId })
      .select()
      .single();

    if (sessionErr || !session) return json({ error: "Could not create game session" }, 500);

    await admin.from("game_participants").insert([
      { session_id: session.id, profile_id: profileId },
      { session_id: session.id, profile_id: partner.profile_id },
    ]);

    await admin
      .from("match_queue")
      .update({ status: "matched" })
      .in("profile_id", [profileId, partner.profile_id]);

    return json({ status: "matched", sessionId: session.id, opponentProfileId: partner.profile_id });
  } catch (e) {
    console.error(e);
    return json({ error: "Internal error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
