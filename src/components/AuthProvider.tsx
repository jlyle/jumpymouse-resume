"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import type { Profile } from "@/lib/supabase/types";

type AuthState = {
  loading: boolean;
  user: User | null;
  profile: Profile | null;
  /** Set when the signed-in user's profile couldn't be loaded. */
  profileError: string | null;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  loading: true,
  user: null,
  profile: null,
  profileError: null,
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(supabaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setProfileError(null);
      return;
    }
    const { data, error } = await supabase().from("profiles").select("*").eq("id", u.id).single();
    setProfile(data ?? null);
    setProfileError(error ? `${error.message}${error.code ? ` (${error.code})` : ""}` : null);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    const sb = supabase();

    sb.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      setUser(data.user);
      await loadProfile(data.user);
      if (active) setLoading(false);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      // Defer the profile query so it doesn't run inside the auth callback.
      setTimeout(() => {
        if (active) loadProfile(u);
      }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(() => loadProfile(user), [loadProfile, user]);

  return (
    <AuthContext.Provider value={{ loading, user, profile, profileError, refreshProfile }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
