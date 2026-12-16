"use client";

import type { User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  completeLocalOnboarding,
  localProfileToRow,
  readLocalGuest,
} from "@/lib/local-guest";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

export type AuthStatus = "loading" | "error" | "ready";
export type CollectorProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  profile: CollectorProfileRow | null;
  isLocal: boolean;
  needsOnboarding: boolean;
  completeOnboarding: (username: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function describeAuthError(error: unknown): string {
  const fallback = "Could not open a guest pass. Try again.";
  const message = error instanceof Error ? error.message : String(error);

  if (/anonymous/i.test(message)) {
    return "Anonymous sign-ins are disabled for this Supabase project. Enable them in Authentication settings.";
  }

  return error instanceof Error ? error.message : fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [isLocal, setIsLocal] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CollectorProfileRow | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const initialize = async (): Promise<void> => {
      await Promise.resolve();

      if (!isSupabaseConfigured()) {
        const guest = readLocalGuest();
        if (cancelled) {
          return;
        }
        setIsLocal(true);
        setUser(null);
        setProfile(localProfileToRow(guest.profile));
        setStatus("ready");
        return;
      }

      try {
        const supabase = createClient();
        const sessionResult = await supabase.auth.getSession();
        let session = sessionResult.data.session;

        if (sessionResult.error) {
          throw sessionResult.error;
        }

        if (!session) {
          const anonymous = await supabase.auth.signInAnonymously();
          if (anonymous.error) {
            throw anonymous.error;
          }
          session = anonymous.data.session;
        }

        if (!session?.user) {
          throw new Error("Supabase did not return a user session.");
        }

        const { data: loadedProfile, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", session.user.id)
          .maybeSingle();

        if (profileError) {
          throw profileError;
        }

        if (!loadedProfile) {
          throw new Error("Collector profile was not created for this guest pass.");
        }

        if (cancelled) {
          return;
        }

        setIsLocal(false);
        setUser(session.user);
        setProfile(loadedProfile);
        setStatus("ready");
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error(
          "Collector sign-in failed:",
          error instanceof Error ? error.message : error,
        );
        console.error("Auth error detail:", describeAuthError(error));
        setStatus("error");
      }
    };

    void initialize();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (isLocal) {
      setProfile(localProfileToRow(readLocalGuest().profile));
      return;
    }

    if (!user) {
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Could not refresh your profile.");
    }

    setProfile(data);
  }, [isLocal, user]);

  const completeOnboarding = useCallback(
    async (username: string): Promise<void> => {
      if (isLocal) {
        if (!/^[a-z0-9_.]{3,24}$/.test(username)) {
          throw new Error("Use 3–24 lowercase letters, numbers, dots, or underscores.");
        }
        setProfile(completeLocalOnboarding(username));
        return;
      }

      const supabase = createClient();
      const { error } = await supabase.rpc("set_username", {
        p_username: username,
      });

      if (error) {
        if (error.message.includes("USERNAME_TAKEN")) {
          throw new Error("That handle is already taken. Try another.");
        }
        if (error.message.includes("INVALID_USERNAME")) {
          throw new Error("Use 3–24 lowercase letters, numbers, dots, or underscores.");
        }
        if (error.message.includes("UNAUTHENTICATED")) {
          throw new Error("Your guest session expired. Refresh and try again.");
        }
        throw new Error("Could not save that handle. Try again.");
      }

      await refreshProfile();
    },
    [isLocal, refreshProfile],
  );

  const retry = useCallback((): void => {
    setStatus("loading");
    setAttempt((current) => current + 1);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      profile,
      isLocal,
      needsOnboarding: Boolean(profile && profile.onboarded_at === null),
      completeOnboarding,
      refreshProfile,
      retry,
    }),
    [completeOnboarding, isLocal, profile, refreshProfile, retry, status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }

  return context;
}
