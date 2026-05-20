import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export interface Profile {
  id: string;
  user_id?: string;
  name: string;
  avatar_url?: string;
  bio?: string;
  aura_score: number;
  aura_level?: string;
  role?: "admin" | "mod" | "user";
  exam_type: "JEE" | "NEET";
  /** "CLASS 11" | "CLASS 12" | "DROPPER" — stored in `stream` column */
  stream?: string;
  target_year?: string;
  streak?: number;
  daily_target?: number;
}

interface AuthContextType {
  user: any | null;
  profile: Profile | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (
    email: string,
    password: string,
    name: string,
    examType: "JEE" | "NEET"
  ) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: any }>;
  refreshProfile: () => Promise<void>;
  updateProfile: (
    updates: Partial<
      Pick<Profile, "name" | "bio" | "target_year" | "avatar_url" | "exam_type" | "stream">
    >
  ) => Promise<{ error: any }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // Profiles table uses `id` as the user UUID (matches auth.users.id)
  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (data) {
      setProfile(data);
    } else if (error?.code === "PGRST116") {
      // Row not found — try legacy user_id column fallback
      const { data: fallback } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .single();
      if (fallback) setProfile(fallback);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) await fetchProfile(user.id);
  }, [user, fetchProfile]);

  const updateProfile = useCallback(
    async (
      updates: Partial<
        Pick<Profile, "name" | "bio" | "target_year" | "avatar_url" | "exam_type" | "stream">
      >
    ) => {
      if (!user?.id) return { error: new Error("Not authenticated") };
      // Try id column first, fall back to user_id
      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", user.id);
      if (!error) {
        setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      }
      return { error };
    },
    [user]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchProfile(session.user.id);
        } else {
          setProfile(null);
        }
      }
    );

    return () => listener.subscription.unsubscribe();
  }, [fetchProfile]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp = async (
    email: string,
    password: string,
    name: string,
    examType: "JEE" | "NEET"
  ) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (!error && data.user) {
      await supabase.from("profiles").upsert({
        id: data.user.id,
        name,
        exam_type: examType,
        aura_score: 0,
        streak: 0,
      });
    }
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    return { error };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        configured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        resetPassword,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
