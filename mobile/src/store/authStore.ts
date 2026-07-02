import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import type { Profile } from "@/types/database";

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  /** True while the initial session/profile bootstrap is still running. */
  isBootstrapping: boolean;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setBootstrapping: (value: boolean) => void;
  reset: () => void;
}

/** Global auth/session + own-profile store. Own profile only - never other users' PII. */
export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  profile: null,
  isBootstrapping: true,
  setSession: (session) => set({ session }),
  setProfile: (profile) => set({ profile }),
  setBootstrapping: (value) => set({ isBootstrapping: value }),
  reset: () => set({ session: null, profile: null, isBootstrapping: false }),
}));
