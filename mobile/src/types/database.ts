// Hand-written TypeScript mirror of the Supabase Postgres schema defined in
// backend/supabase/migrations/0001_init.sql, 0002_rls.sql, 0003_storage.sql.
// Keep this in sync manually if the backend schema changes - the backend is
// not modified by the mobile app.

// ---------------------------------------------------------------------------
// ENUMS
// ---------------------------------------------------------------------------
export type GenderType = "male" | "female"; // schema keeps room for more later (see dating_preference note)
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type DatingIntent = "serious" | "casual" | "friendship_first";
export type GameType = "snake_ladder";
export type GameSessionStatus = "waiting" | "active" | "completed" | "abandoned";
export type RevealChoice = "reveal" | "play_again" | "pass";
export type MatchStatus = "pending_reveal" | "matched" | "passed" | "unmatched";
export type ReportStatus = "open" | "reviewed" | "actioned" | "dismissed";
export type CouponRedemptionStatus = "locked" | "unlocked" | "used" | "expired";
export type AdminRole = "admin" | "moderator";
export type GameParticipantResult = "win" | "lose" | "draw";
export type MatchQueueStatus = "searching" | "matched" | "cancelled";

// ---------------------------------------------------------------------------
// TABLES (full row shapes as returned by Supabase)
// ---------------------------------------------------------------------------

/** Full `profiles` row. Contains PII - only ever query/display for auth.uid() itself. */
export interface Profile {
  id: string;
  phone: string | null;
  email: string | null;
  full_name: string | null;
  date_of_birth: string | null; // ISO date
  gender: GenderType | null;
  dating_preference: GenderType[];
  city: string | null;
  first_name: string | null;
  interests: string[];
  food_preferences: string[];
  dating_intent: DatingIntent | null;
  bio: string | null;
  verification_status: VerificationStatus;
  id_document_url: string | null;
  selfie_url: string | null;
  is_suspended: boolean;
  is_blocked_by_admin: boolean;
  suspension_reason: string | null;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Row from the `public_profiles` VIEW - the only shape allowed for any user
 * other than yourself (opponent, match, chat partner, etc). Never exposes
 * phone/email/full_name/date_of_birth/id_document_url/selfie_url.
 */
export interface PublicProfile {
  id: string;
  first_name: string | null;
  age: number | null;
  gender: GenderType | null;
  city: string | null;
  interests: string[];
  food_preferences: string[];
  dating_intent: DatingIntent | null;
  bio: string | null;
  verification_status: VerificationStatus;
  is_verified: boolean;
  photo_urls: string[];
}

export interface ProfilePhoto {
  id: string;
  profile_id: string;
  url: string;
  position: 1 | 2 | 3;
  is_primary: boolean;
  created_at: string;
}

export interface VerificationRequest {
  id: string;
  profile_id: string;
  id_document_url: string;
  selfie_url: string;
  status: VerificationStatus;
  reviewer_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface MatchQueueRow {
  id: string;
  profile_id: string;
  city: string;
  gender: GenderType;
  seeking_gender: GenderType;
  dating_intent: DatingIntent | null;
  status: MatchQueueStatus;
  created_at: string;
}

export interface GameSession {
  id: string;
  game_type: GameType;
  status: GameSessionStatus;
  board_state: Record<string, unknown>;
  current_turn_profile_id: string | null;
  winner_profile_id: string | null;
  created_at: string;
  ended_at: string | null;
}

export interface GameParticipant {
  id: string;
  session_id: string;
  profile_id: string;
  position_on_board: number;
  result: GameParticipantResult | null;
  joined_at: string;
}

export interface GamePromptResponse {
  id: string;
  session_id: string;
  profile_id: string;
  prompt_key: string;
  response: string;
  created_at: string;
}

export interface MatchRow {
  id: string;
  game_session_id: string | null;
  user_a: string;
  user_b: string;
  status: MatchStatus;
  created_at: string;
  updated_at: string;
}

export interface RevealChoiceRow {
  id: string;
  match_id: string;
  profile_id: string;
  choice: RevealChoice;
  created_at: string;
}

export interface Conversation {
  id: string;
  match_id: string;
  is_active: boolean;
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  contains_flagged_content: boolean;
  flagged_reason: string | null;
  created_at: string;
}

export interface Report {
  id: string;
  reporter_id: string;
  reported_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface Block {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export interface Unmatch {
  id: string;
  match_id: string;
  initiated_by: string;
  reason: string | null;
  created_at: string;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  address: string | null;
  cuisine: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Coupon {
  id: string;
  restaurant_id: string;
  code: string;
  discount_offer: string;
  terms: string | null;
  expiry_date: string;
  is_active: boolean;
  created_at: string;
}

export interface MeetupAgreement {
  id: string;
  match_id: string;
  profile_id: string;
  agreed: boolean;
  created_at: string;
}

export interface CouponRedemption {
  id: string;
  match_id: string;
  coupon_id: string | null;
  status: CouponRedemptionStatus;
  unlocked_at: string | null;
  used_at: string | null;
  created_at: string;
}

/** Joined shape used by the Coupon screen. */
export interface CouponRedemptionWithDetails extends CouponRedemption {
  coupon: (Coupon & { restaurant: Restaurant | null }) | null;
}
