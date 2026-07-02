// Hand-written TypeScript types mirroring
// backend/supabase/migrations/0001_init.sql, 0002_rls.sql, 0003_storage.sql
//
// Only the tables/columns the admin dashboard actually reads or writes are
// modeled here. Keep in sync with the SQL migrations if the schema changes.

export type GenderType = "male" | "female";

export type VerificationStatusType =
  | "unverified"
  | "pending"
  | "verified"
  | "rejected";

export type DatingIntentType = "serious" | "casual" | "friendship_first";

export type ReportStatusType = "open" | "reviewed" | "actioned" | "dismissed";

export type CouponRedemptionStatus = "locked" | "unlocked" | "used" | "expired";

export type AdminRoleType = "admin" | "moderator";

export type MatchStatusType =
  | "pending_reveal"
  | "matched"
  | "passed"
  | "unmatched";

export interface AdminUserRow {
  id: string;
  role: AdminRoleType;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  phone: string | null;
  email: string | null;
  full_name: string | null;
  date_of_birth: string | null;
  gender: GenderType | null;
  dating_preference: GenderType[];
  city: string | null;
  first_name: string | null;
  interests: string[];
  food_preferences: string[];
  dating_intent: DatingIntentType | null;
  bio: string | null;
  verification_status: VerificationStatusType;
  id_document_url: string | null;
  selfie_url: string | null;
  is_suspended: boolean;
  is_blocked_by_admin: boolean;
  suspension_reason: string | null;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
}

export type ProfileUpdate = Partial<
  Pick<
    ProfileRow,
    | "verification_status"
    | "is_suspended"
    | "is_blocked_by_admin"
    | "suspension_reason"
  >
>;

export interface ProfilePhotoRow {
  id: string;
  profile_id: string;
  url: string;
  position: number;
  is_primary: boolean;
  created_at: string;
}

export interface VerificationRequestRow {
  id: string;
  profile_id: string;
  id_document_url: string;
  selfie_url: string;
  status: VerificationStatusType;
  reviewer_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type VerificationRequestUpdate = Partial<
  Pick<
    VerificationRequestRow,
    "status" | "reviewer_notes" | "reviewed_by" | "reviewed_at"
  >
>;

export interface MatchRow {
  id: string;
  game_session_id: string | null;
  user_a: string;
  user_b: string;
  status: MatchStatusType;
  created_at: string;
  updated_at: string;
}

export interface ReportRow {
  id: string;
  reporter_id: string;
  reported_id: string;
  reason: string;
  details: string | null;
  status: ReportStatusType;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type ReportUpdate = Partial<
  Pick<ReportRow, "status" | "reviewed_by" | "reviewed_at">
>;

export interface BlockRow {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export interface RestaurantRow {
  id: string;
  name: string;
  city: string;
  address: string | null;
  cuisine: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
}

export type RestaurantInsert = Omit<RestaurantRow, "id" | "created_at">;
export type RestaurantUpdate = Partial<RestaurantInsert>;

export interface CouponRow {
  id: string;
  restaurant_id: string;
  code: string;
  discount_offer: string;
  terms: string | null;
  expiry_date: string;
  is_active: boolean;
  created_at: string;
}

export type CouponInsert = Omit<CouponRow, "id" | "created_at">;
export type CouponUpdate = Partial<CouponInsert>;

export interface CouponRedemptionRow {
  id: string;
  match_id: string;
  coupon_id: string | null;
  status: CouponRedemptionStatus;
  unlocked_at: string | null;
  used_at: string | null;
  created_at: string;
}

export type CouponRedemptionUpdate = Partial<
  Pick<CouponRedemptionRow, "status" | "used_at">
>;

// Simple table-name -> Row/Insert/Update map, used for reference typing and
// by generic helpers (e.g. Dashboard's count-query helper) that need to
// constrain a table name parameter to a known table. Deliberately NOT passed
// as the `createClient<Database>` generic — see the comment in
// `src/lib/supabase.ts` for why. Each page instead imports the specific Row
// types below and casts query results explicitly.
export interface Database {
  public: {
    Tables: {
      admin_users: {
        Row: AdminUserRow;
        Insert: Partial<AdminUserRow>;
        Update: Partial<AdminUserRow>;
      };
      profiles: {
        Row: ProfileRow;
        Insert: Partial<ProfileRow>;
        Update: ProfileUpdate;
      };
      profile_photos: {
        Row: ProfilePhotoRow;
        Insert: Partial<ProfilePhotoRow>;
        Update: Partial<ProfilePhotoRow>;
      };
      verification_requests: {
        Row: VerificationRequestRow;
        Insert: Partial<VerificationRequestRow>;
        Update: VerificationRequestUpdate;
      };
      matches: {
        Row: MatchRow;
        Insert: Partial<MatchRow>;
        Update: Partial<MatchRow>;
      };
      reports: {
        Row: ReportRow;
        Insert: Partial<ReportRow>;
        Update: ReportUpdate;
      };
      blocks: {
        Row: BlockRow;
        Insert: Partial<BlockRow>;
        Update: Partial<BlockRow>;
      };
      restaurants: {
        Row: RestaurantRow;
        Insert: RestaurantInsert;
        Update: RestaurantUpdate;
      };
      coupons: {
        Row: CouponRow;
        Insert: CouponInsert;
        Update: CouponUpdate;
      };
      coupon_redemptions: {
        Row: CouponRedemptionRow;
        Insert: Partial<CouponRedemptionRow>;
        Update: CouponRedemptionUpdate;
      };
    };
  };
}
