"use client";

import type { User } from "@supabase/supabase-js";
import { z } from "zod";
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
  isValidUsername,
  normalizeUsernameInput,
  usernameToLoginEmail,
} from "@/lib/account";
import { postJson } from "@/lib/api-client";
import { markIntroTourPending } from "@/lib/intro-tour";
import {
  completeLocalOnboarding,
  localProfileToRow,
  readLocalGuest,
} from "@/lib/local-guest";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { LinkAccountResponse } from "@/types/api";
import type { Database } from "@/types/database";

export type AuthStatus = "loading" | "error" | "ready";
export type CollectorProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  profile: CollectorProfileRow | null;
  isLocal: boolean;
  isAnonymous: boolean;
  needsOnboarding: boolean;
  completeOnboarding: (username: string) => Promise<void>;
  createAccount: (username: string, password: string) => Promise<void>;
  linkAccount: (password: string) => Promise<void>;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  retry: () => void;
}

const CollectorProfileRowSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  friend_code: z.string(),
  museum_tickets: z.number().int().nonnegative(),
  last_pack_opened_at: z.string().nullable(),
  active_wallpaper_id: z.string().nullable(),
  unlocked_cosmetics: z.array(z.string()),
  created_at: z.string(),
  updated_at: z.string(),
  onboarded_at: z.string().nullable(),
});

const AuthContext = createContext<AuthContextValue | null>(null);

function describeAuthError(error: unknown): string {
  const fallback = "Could not open a guest pass. Try again.";
  const message = error instanceof Error ? error.message : String(error);

  if (/anonymous/i.test(message)) {
    return "Anonymous sign-ins are disabled for this Supabase project. Enable them in Authentication settings.";
  }

  return error instanceof Error ? error.message : fallback;
}

async function loadProfileRow(userId: string): Promise<CollectorProfileRow> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Collector profile was not created for this guest pass.");
  }

  return data;
}

function describeUsernameError(message: string): string {
  if (message.includes("USERNAME_TAKEN")) {
    return "That handle is already taken. Try another.";
  }
  if (message.includes("INVALID_USERNAME")) {
    return "Use 3–24 lowercase letters, numbers, dots, or underscores.";
  }
  if (message.includes("UNAUTHENTICATED")) {
    return "Your session expired. Refresh and try again.";
  }
  return "Could not save that handle. Try again.";
}

interface AuthInitResult {
  isLocal: boolean;
  user: User | null;
  profile: CollectorProfileRow;
}

let authInitializationPromise: Promise<AuthInitResult> | null = null;

async function initializeAuthState(): Promise<AuthInitResult> {
  if (!isSupabaseConfigured()) {
    const guest = readLocalGuest();
    return {
      isLocal: true,
      user: null,
      profile: localProfileToRow(guest.profile),
    };
  }

  const supabase = createClient();
  const sessionResult = await supabase.auth.getSession();
  let session = sessionResult.error ? null : sessionResult.data.session;
  let loadedProfile: CollectorProfileRow | null = null;

  const clearLocalSession = async (): Promise<void> => {
    const result = await supabase.auth.signOut({ scope: "local" });
    if (result.error) {
      console.warn(
        "Could not clear the stale local session:",
        result.error.message,
      );
    }
  };

  if (sessionResult.error) {
    console.warn(
      "Clearing an unreadable Supabase session:",
      sessionResult.error.message,
    );
    await clearLocalSession();
  }

  if (session?.user) {
    const { data: existingProfile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .maybeSingle();

    if (profileError) {
      const message = profileError.message.toLowerCase();
      const staleAuthError =
        profileError.code === "PGRST301" ||
        profileError.code === "PGRST303" ||
        message.includes("jwt") ||
        message.includes("row-level security");

      if (!staleAuthError) {
        throw new Error(profileError.message);
      }

      console.warn(
        "Clearing an expired collector session:",
        profileError.message,
      );
      await clearLocalSession();
      session = null;
    } else if (existingProfile) {
      loadedProfile = existingProfile;
    } else {
      // A browser cookie can outlive a deleted account. Drop it and start fresh.
      console.warn("Clearing a session for a missing collector profile.");
      await clearLocalSession();
      session = null;
    }
  }

  if (!session) {
    await clearLocalSession();

    const anonymous = await supabase.auth.signInAnonymously();
    if (anonymous.error) {
      throw anonymous.error;
    }
    session = anonymous.data.session;
  }

  if (!session?.user) {
    throw new Error("Supabase did not return a user session.");
  }

  if (!loadedProfile) {
    const { data: newProfile, error: newProfileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .maybeSingle();

    if (newProfileError) {
      throw new Error(newProfileError.message);
    }

    if (!newProfile) {
      throw new Error("Collector profile was not created for this guest pass.");
    }

    loadedProfile = newProfile;
  }

  return {
    isLocal: false,
    user: session.user,
    profile: loadedProfile,
  };
}

function getAuthInitialization(): Promise<AuthInitResult> {
  if (!authInitializationPromise) {
    authInitializationPromise = initializeAuthState().finally(() => {
      authInitializationPromise = null;
    });
  }

  return authInitializationPromise;
}

function describeSignInError(error: {
  code?: string;
  status?: number;
  message: string;
}): string {
  if (error.code === "invalid_credentials") {
    return "Incorrect username or password.";
  }

  if (error.code === "email_not_confirmed") {
    return "This account is not ready to sign in yet.";
  }

  if (error.status === 429 || error.code === "over_request_rate_limit") {
    return "Too many attempts. Wait a moment and try again.";
  }

  return error.message || "Could not sign in. Try again.";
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
      try {
        const result = await getAuthInitialization();

        if (cancelled) {
          return;
        }

        setIsLocal(result.isLocal);
        setUser(result.user);
        setProfile(result.profile);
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

    const data = await loadProfileRow(user.id);
    setProfile(data);
  }, [isLocal, user]);

  const completeOnboarding = useCallback(
    async (username: string): Promise<void> => {
      if (isLocal) {
        if (!/^[a-z0-9_.]{3,24}$/.test(username)) {
          throw new Error("Use 3–24 lowercase letters, numbers, dots, or underscores.");
        }
        const nextProfile = completeLocalOnboarding(username);
        markIntroTourPending(nextProfile.id);
        setProfile(nextProfile);
        return;
      }

      if (!user) {
        throw new Error("Your guest session expired. Refresh and try again.");
      }

      const supabase = createClient();
      const { data: savedProfileData, error } = await supabase.rpc(
        "set_username",
        {
          p_username: username,
        },
      );

      if (error) {
        throw new Error(describeUsernameError(error.message));
      }

      const sessionResult = await supabase.auth.getSession();
      const activeUser = sessionResult.data.session?.user ?? user;
      const parsedSavedProfile = CollectorProfileRowSchema.safeParse(
        savedProfileData,
      );
      const updatedProfile =
        parsedSavedProfile.success && parsedSavedProfile.data.id === activeUser.id
          ? parsedSavedProfile.data
          : await loadProfileRow(activeUser.id);

      markIntroTourPending(activeUser.id);

      if (activeUser.id !== user.id) {
        setUser(activeUser);
      }

      setProfile(updatedProfile);
    },
    [isLocal, user],
  );

  const createAccount = useCallback(
    async (username: string, password: string): Promise<void> => {
      if (isLocal) {
        await completeOnboarding(username);
        return;
      }

      if (!isValidUsername(username)) {
        throw new Error("Use 3–24 lowercase letters, numbers, dots, or underscores.");
      }

      if (password.length < 8) {
        throw new Error("Use a password with at least 8 characters.");
      }

      if (!user) {
        throw new Error("Your session expired. Refresh the page and try again.");
      }

      const supabase = createClient();
      const { error: usernameError } = await supabase.rpc("set_username", {
        p_username: username,
      });

      if (usernameError) {
        throw new Error(describeUsernameError(usernameError.message));
      }

      // Convert the temporary guest session into a permanent username+password
      // account before exposing the app, so a new user is never left as a guest.
      const linked = await postJson<LinkAccountResponse>("/api/account/link", {
        password,
      });
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: usernameToLoginEmail(linked.username),
          password,
        });

      if (signInError || !data.user) {
        throw new Error(
          "Your account was created, but automatic sign-in failed. Sign in with your username and password.",
        );
      }

      const createdProfile = await loadProfileRow(data.user.id);
      markIntroTourPending(data.user.id);
      setUser(data.user);
      setProfile(createdProfile);
      setStatus("ready");
    },
    [completeOnboarding, isLocal, user],
  );

  const linkAccount = useCallback(
    async (password: string): Promise<void> => {
      if (isLocal) {
        throw new Error("Connect a Supabase project to link an account.");
      }

      if (!user) {
        throw new Error("Your guest session expired. Refresh the page and try again.");
      }

      const linked = await postJson<LinkAccountResponse>("/api/account/link", {
        password,
      });

      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: usernameToLoginEmail(linked.username),
        password,
      });

      if (error || !data.user) {
        throw new Error(
          "Your account was linked, but automatic sign-in failed. Sign in with your username and password.",
        );
      }

      const linkedProfile = await loadProfileRow(data.user.id);
      setUser(data.user);
      setProfile(linkedProfile);
      setStatus("ready");
    },
    [isLocal, user],
  );

  const signIn = useCallback(
    async (rawUsername: string, password: string): Promise<void> => {
      if (isLocal) {
        throw new Error("Connect a Supabase project to sign in.");
      }

      const username = normalizeUsernameInput(rawUsername);

      if (!isValidUsername(username)) {
        throw new Error("Use 3–24 lowercase letters, numbers, dots, or underscores.");
      }

      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: usernameToLoginEmail(username),
        password,
      });

      if (error || !data.user) {
        throw new Error(
          error ? describeSignInError(error) : "Could not sign in. Try again.",
        );
      }

      const loadedProfile = await loadProfileRow(data.user.id);
      setUser(data.user);
      setProfile(loadedProfile);
      setStatus("ready");
    },
    [isLocal],
  );

  const signOut = useCallback(async (): Promise<void> => {
    if (isLocal) {
      throw new Error("Connect a Supabase project to sign out.");
    }

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw new Error(error.message);
    }

    setUser(null);
    setProfile(null);
    setStatus("loading");
    setAttempt((current) => current + 1);
  }, [isLocal]);

  const retry = useCallback((): void => {
    setStatus("loading");
    setAttempt((current) => current + 1);
  }, []);

  const isAnonymous = isLocal || Boolean(user?.is_anonymous);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      profile,
      isLocal,
      isAnonymous,
      needsOnboarding: Boolean(profile && profile.onboarded_at === null),
      completeOnboarding,
      createAccount,
      linkAccount,
      signIn,
      signOut,
      refreshProfile,
      retry,
    }),
    [
      completeOnboarding,
      createAccount,
      isAnonymous,
      isLocal,
      linkAccount,
      profile,
      refreshProfile,
      retry,
      signIn,
      signOut,
      status,
      user,
    ],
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
