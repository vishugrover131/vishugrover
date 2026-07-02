import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import type { AdminRoleType } from "../types/database";

interface AuthState {
  loading: boolean;
  session: Session | null;
  adminRole: AdminRoleType | null;
  /** true once we've confirmed the signed-in user has no admin_users row */
  notAnAdmin: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

async function fetchAdminRole(userId: string): Promise<AdminRoleType | null> {
  const { data, error } = await supabase
    .from("admin_users")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) return null;
  return data.role;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRoleType | null>(null);
  const [notAnAdmin, setNotAnAdmin] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function init() {
      const {
        data: { session: initialSession },
      } = await supabase.auth.getSession();

      if (!isMounted) return;

      if (initialSession) {
        const role = await fetchAdminRole(initialSession.user.id);
        if (!isMounted) return;
        if (role) {
          setSession(initialSession);
          setAdminRole(role);
        } else {
          setNotAnAdmin(true);
          await supabase.auth.signOut();
        }
      }
      setLoading(false);
    }

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!isMounted) return;
      if (!newSession) {
        setSession(null);
        setAdminRole(null);
        return;
      }
      const role = await fetchAdminRole(newSession.user.id);
      if (!isMounted) return;
      if (role) {
        setNotAnAdmin(false);
        setSession(newSession);
        setAdminRole(role);
      } else {
        setNotAnAdmin(true);
        setSession(null);
        setAdminRole(null);
        await supabase.auth.signOut();
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signIn(email: string, password: string): Promise<string | null> {
    setNotAnAdmin(false);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return error.message;
    return null;
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
    setAdminRole(null);
  }

  return (
    <AuthContext.Provider
      value={{ loading, session, adminRole, notAnAdmin, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
