// Typed helper functions wrapping every Supabase call the app makes.
// Screens should call into this module rather than using `supabase` directly
// so the query shapes / table names stay in one reviewable place.

import { supabase } from "./supabase";
import type {
  Block,
  Conversation,
  Coupon,
  CouponRedemptionWithDetails,
  DatingIntent,
  GameParticipant,
  GamePromptResponse,
  GameSession,
  MatchRow,
  MeetupAgreement,
  Message,
  Profile,
  ProfilePhoto,
  PublicProfile,
  Report,
  RevealChoice,
  VerificationRequest,
} from "@/types/database";

// ---------------------------------------------------------------------------
// AUTH
// ---------------------------------------------------------------------------

export async function signInWithPhoneOtp(phone: string) {
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) throw error;
}

export async function signInWithEmailOtp(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email });
  if (error) throw error;
}

export async function verifyPhoneOtp(phone: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) throw error;
  return data;
}

export async function verifyEmailOtp(email: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// PROFILE (own, private - full PII, auth.uid() only)
// ---------------------------------------------------------------------------

export async function getMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export interface ProfileSetupInput {
  full_name: string;
  date_of_birth: string; // ISO yyyy-mm-dd
  gender: "male" | "female";
  city: string;
  first_name: string;
  interests: string[];
  food_preferences: string[];
  dating_intent: DatingIntent;
  bio: string;
}

/** Client-side mirror of the DB's `age_over_18` CHECK constraint. */
export function isAtLeast18(dobIso: string): boolean {
  const dob = new Date(dobIso);
  if (Number.isNaN(dob.getTime())) return false;
  const eighteenYearsAgo = new Date();
  eighteenYearsAgo.setFullYear(eighteenYearsAgo.getFullYear() - 18);
  return dob.getTime() <= eighteenYearsAgo.getTime();
}

export async function upsertProfileSetup(userId: string, input: ProfileSetupInput) {
  if (!isAtLeast18(input.date_of_birth)) {
    throw new Error("You must be at least 18 years old to use PlayMatch.");
  }
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: input.full_name,
      date_of_birth: input.date_of_birth,
      gender: input.gender,
      city: input.city,
      first_name: input.first_name,
      interests: input.interests,
      food_preferences: input.food_preferences,
      dating_intent: input.dating_intent,
      bio: input.bio,
      onboarding_complete: true,
    })
    .eq("id", userId);
  if (error) throw error;
}

export async function updateEmailOrPhoneIfMissing(userId: string, fields: { phone?: string; email?: string }) {
  const { error } = await supabase.from("profiles").update(fields).eq("id", userId);
  if (error) throw error;
}

/** Partial update used by the settings/edit-profile screen for public-facing fields. */
export interface ProfileEditableFields {
  city?: string;
  bio?: string;
  interests?: string[];
  food_preferences?: string[];
  dating_intent?: DatingIntent;
}

export async function updateProfileFields(userId: string, fields: ProfileEditableFields) {
  const { error } = await supabase.from("profiles").update(fields).eq("id", userId);
  if (error) throw error;
}

/** Ensures a bare `profiles` row exists right after first auth (id/phone/email only). */
export async function ensureProfileRow(userId: string, fields: { phone?: string | null; email?: string | null }) {
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, ...fields }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// PHOTOS
// ---------------------------------------------------------------------------

export async function uploadProfilePhoto(
  userId: string,
  position: 1 | 2 | 3,
  fileUri: string,
  contentType = "image/jpeg"
): Promise<string> {
  const ext = contentType === "image/png" ? "png" : "jpg";
  const path = `${userId}/photo${position}.${ext}`;
  const response = await fetch(fileUri);
  const arrayBuffer = await response.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from("profile-photos")
    .upload(path, arrayBuffer, { contentType, upsert: true });
  if (uploadError) throw uploadError;

  const { data: publicUrl } = supabase.storage.from("profile-photos").getPublicUrl(path);

  // profile_photos has UNIQUE(profile_id, position) - upsert on that pair so
  // re-uploading a slot replaces it instead of hitting the max-3 trigger.
  const { error: dbError } = await supabase
    .from("profile_photos")
    .upsert(
      { profile_id: userId, url: publicUrl.publicUrl, position, is_primary: position === 1 },
      { onConflict: "profile_id,position" }
    );
  if (dbError) throw dbError;

  return publicUrl.publicUrl;
}

export async function getMyPhotos(userId: string): Promise<ProfilePhoto[]> {
  const { data, error } = await supabase
    .from("profile_photos")
    .select("*")
    .eq("profile_id", userId)
    .order("position");
  if (error) throw error;
  return (data ?? []) as ProfilePhoto[];
}

// ---------------------------------------------------------------------------
// IDENTITY VERIFICATION
// ---------------------------------------------------------------------------

export async function uploadVerificationDoc(
  userId: string,
  kind: "id" | "selfie",
  fileUri: string,
  contentType = "image/jpeg"
): Promise<string> {
  const ext = contentType === "image/png" ? "png" : "jpg";
  const path = `${userId}/${kind}.${ext}`;
  const response = await fetch(fileUri);
  const arrayBuffer = await response.arrayBuffer();

  const { error } = await supabase.storage
    .from("verification-docs")
    .upload(path, arrayBuffer, { contentType, upsert: true });
  if (error) throw error;
  return path; // private bucket - store the path, not a public URL
}

export async function submitVerification(idDocumentPath: string, selfiePath: string) {
  const { data, error } = await supabase.functions.invoke("submit-verification", {
    body: { idDocumentPath, selfiePath },
  });
  if (error) throw error;
  return data as { status: string; message: string };
}

export async function getLatestVerificationRequest(userId: string): Promise<VerificationRequest | null> {
  const { data, error } = await supabase
    .from("verification_requests")
    .select("*")
    .eq("profile_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as VerificationRequest | null;
}

// ---------------------------------------------------------------------------
// PUBLIC PROFILES (anyone but self - view only, never PII)
// ---------------------------------------------------------------------------

export async function getPublicProfile(profileId: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase.from("public_profiles").select("*").eq("id", profileId).maybeSingle();
  if (error) throw error;
  return data as PublicProfile | null;
}

// ---------------------------------------------------------------------------
// MATCHMAKING
// ---------------------------------------------------------------------------

export type MatchUsersResponse =
  | { status: "waiting"; message?: string }
  | { status: "matched"; sessionId: string; opponentProfileId: string }
  | { error: string };

export async function findMatch(): Promise<MatchUsersResponse> {
  const { data, error } = await supabase.functions.invoke("match-users", { body: {} });
  if (error) throw error;
  return data as MatchUsersResponse;
}

export async function cancelMatchQueue(userId: string) {
  const { error } = await supabase.from("match_queue").delete().eq("profile_id", userId);
  if (error) throw error;
}

export function subscribeToMatchQueueSelf(userId: string, onChange: () => void) {
  const channel = supabase
    .channel(`match_queue_self_${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "match_queue", filter: `profile_id=eq.${userId}` },
      onChange
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// GAME SESSION
// ---------------------------------------------------------------------------

export async function getGameSession(sessionId: string): Promise<GameSession | null> {
  const { data, error } = await supabase.from("game_sessions").select("*").eq("id", sessionId).maybeSingle();
  if (error) throw error;
  return data as GameSession | null;
}

export async function getGameParticipants(sessionId: string): Promise<GameParticipant[]> {
  const { data, error } = await supabase.from("game_participants").select("*").eq("session_id", sessionId);
  if (error) throw error;
  return (data ?? []) as GameParticipant[];
}

export function subscribeToGameSession(sessionId: string, onChange: (session: GameSession) => void) {
  const channel = supabase
    .channel(`game_session_${sessionId}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "game_sessions", filter: `id=eq.${sessionId}` },
      (payload) => onChange(payload.new as GameSession)
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToGameParticipants(sessionId: string, onChange: () => void) {
  const channel = supabase
    .channel(`game_participants_${sessionId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "game_participants", filter: `session_id=eq.${sessionId}` },
      onChange
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export async function updateParticipantPosition(sessionId: string, profileId: string, position: number) {
  const { error } = await supabase
    .from("game_participants")
    .update({ position_on_board: position })
    .eq("session_id", sessionId)
    .eq("profile_id", profileId);
  if (error) throw error;
}

export async function setParticipantResult(
  sessionId: string,
  profileId: string,
  result: "win" | "lose" | "draw"
) {
  const { error } = await supabase
    .from("game_participants")
    .update({ result })
    .eq("session_id", sessionId)
    .eq("profile_id", profileId);
  if (error) throw error;
}

export async function passTurn(sessionId: string, nextTurnProfileId: string) {
  const { error } = await supabase
    .from("game_sessions")
    .update({ current_turn_profile_id: nextTurnProfileId })
    .eq("id", sessionId);
  if (error) throw error;
}

export async function completeGame(sessionId: string, winnerProfileId: string) {
  const { error } = await supabase
    .from("game_sessions")
    .update({ status: "completed", winner_profile_id: winnerProfileId, ended_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (error) throw error;
}

export async function submitPromptResponse(
  sessionId: string,
  profileId: string,
  promptKey: string,
  response: string
) {
  const { error } = await supabase
    .from("game_prompt_responses")
    .insert({ session_id: sessionId, profile_id: profileId, prompt_key: promptKey, response });
  if (error) throw error;
}

export async function getPromptResponses(sessionId: string): Promise<GamePromptResponse[]> {
  const { data, error } = await supabase
    .from("game_prompt_responses")
    .select("*")
    .eq("session_id", sessionId);
  if (error) throw error;
  return (data ?? []) as GamePromptResponse[];
}

// ---------------------------------------------------------------------------
// MATCHES + REVEAL
// ---------------------------------------------------------------------------

/** Creates the `matches` row for a completed game session if it doesn't already exist. */
export async function ensureMatchForSession(
  gameSessionId: string,
  userA: string,
  userB: string
): Promise<MatchRow> {
  const { data: existing, error: existingErr } = await supabase
    .from("matches")
    .select("*")
    .eq("game_session_id", gameSessionId)
    .maybeSingle();
  if (existingErr) throw existingErr;
  if (existing) return existing as MatchRow;

  const { data: created, error: createErr } = await supabase
    .from("matches")
    .insert({ game_session_id: gameSessionId, user_a: userA, user_b: userB })
    .select("*")
    .single();

  if (createErr) {
    // 23505 = unique_violation: the other participant's client won the race
    // to create this session's match row first. Re-fetch instead of failing.
    if (createErr.code === "23505") {
      const { data: raceWinner, error: refetchErr } = await supabase
        .from("matches")
        .select("*")
        .eq("game_session_id", gameSessionId)
        .single();
      if (refetchErr) throw refetchErr;
      return raceWinner as MatchRow;
    }
    throw createErr;
  }
  return created as MatchRow;
}

export async function getMatch(matchId: string): Promise<MatchRow | null> {
  const { data, error } = await supabase.from("matches").select("*").eq("id", matchId).maybeSingle();
  if (error) throw error;
  return data as MatchRow | null;
}

export function subscribeToMatch(matchId: string, onChange: (match: MatchRow) => void) {
  const channel = supabase
    .channel(`match_${matchId}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${matchId}` },
      (payload) => onChange(payload.new as MatchRow)
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export async function submitRevealChoice(matchId: string, profileId: string, choice: RevealChoice) {
  const { error } = await supabase
    .from("reveal_choices")
    .upsert({ match_id: matchId, profile_id: profileId, choice }, { onConflict: "match_id,profile_id" });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// CHAT
// ---------------------------------------------------------------------------

export async function getConversationForMatch(matchId: string): Promise<Conversation | null> {
  const { data, error } = await supabase.from("conversations").select("*").eq("match_id", matchId).maybeSingle();
  if (error) throw error;
  return data as Conversation | null;
}

export async function getMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Message[];
}

// Lightweight client-side pre-check mirroring the backend's
// `looks_like_phone_number` SQL function, used to warn before send (the
// server-side trigger still authoritatively flags the stored message).
const PHONE_LIKE_REGEX = /(\+?\d[\s\-.]?){7,}/;

export function looksLikePhoneNumber(text: string): boolean {
  return PHONE_LIKE_REGEX.test(text);
}

export async function sendMessage(conversationId: string, senderId: string, content: string): Promise<Message> {
  const { data, error } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, sender_id: senderId, content })
    .select("*")
    .single();
  if (error) throw error;
  return data as Message;
}

export function subscribeToMessages(conversationId: string, onInsert: (message: Message) => void) {
  const channel = supabase
    .channel(`messages_${conversationId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
      (payload) => onInsert(payload.new as Message)
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// SAFETY: report / block / unmatch
// ---------------------------------------------------------------------------

export async function reportUser(
  reporterId: string,
  reportedId: string,
  reason: string,
  details: string
): Promise<Report> {
  const { data, error } = await supabase
    .from("reports")
    .insert({ reporter_id: reporterId, reported_id: reportedId, reason, details: details || null })
    .select("*")
    .single();
  if (error) throw error;
  return data as Report;
}

export async function blockUser(blockerId: string, blockedId: string): Promise<Block> {
  const { data, error } = await supabase
    .from("blocks")
    .insert({ blocker_id: blockerId, blocked_id: blockedId })
    .select("*")
    .single();
  if (error) throw error;
  return data as Block;
}

export async function unmatch(matchId: string, initiatedBy: string, reason?: string) {
  // Note: RLS does not grant clients UPDATE on `conversations`, so we can't
  // flip `is_active` from here. Inserting the unmatch record is sufficient
  // for MVP; the app also immediately stops rendering the chat locally and
  // navigates away, per the product spec.
  const { error } = await supabase
    .from("unmatches")
    .insert({ match_id: matchId, initiated_by: initiatedBy, reason: reason ?? null });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// COUPONS / SAFE MEETUP
// ---------------------------------------------------------------------------

export async function agreeToMeetup(matchId: string, profileId: string): Promise<MeetupAgreement> {
  const { data, error } = await supabase
    .from("meetup_agreements")
    .upsert({ match_id: matchId, profile_id: profileId, agreed: true }, { onConflict: "match_id,profile_id" })
    .select("*")
    .single();
  if (error) throw error;
  return data as MeetupAgreement;
}

export async function getMeetupAgreements(matchId: string): Promise<MeetupAgreement[]> {
  const { data, error } = await supabase.from("meetup_agreements").select("*").eq("match_id", matchId);
  if (error) throw error;
  return (data ?? []) as MeetupAgreement[];
}

export async function getCouponRedemption(matchId: string): Promise<CouponRedemptionWithDetails | null> {
  const { data, error } = await supabase
    .from("coupon_redemptions")
    .select("*, coupon:coupons(*, restaurant:restaurants(*))")
    .eq("match_id", matchId)
    .maybeSingle();
  if (error) throw error;
  return data as CouponRedemptionWithDetails | null;
}

export function subscribeToCouponRedemption(matchId: string, onChange: () => void) {
  const channel = supabase
    .channel(`coupon_redemption_${matchId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "coupon_redemptions", filter: `match_id=eq.${matchId}` },
      onChange
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToMeetupAgreements(matchId: string, onChange: () => void) {
  const channel = supabase
    .channel(`meetup_agreements_${matchId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "meetup_agreements", filter: `match_id=eq.${matchId}` },
      onChange
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export type { Coupon };
