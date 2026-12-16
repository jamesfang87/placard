"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import {
  AccountModal,
  type AccountMode,
} from "@/components/profile/AccountModal";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { preloadCatalogSnapshot } from "@/lib/catalog-client";

const USERNAME_PATTERN = /^[a-z0-9_.]{3,24}$/;
const MIN_USERNAME_LENGTH = 3;
const MAX_USERNAME_LENGTH = 24;

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const {
    status,
    profile,
    needsOnboarding,
    completeOnboarding,
    createAccount,
    retry,
    isLocal,
  } = useAuth();
  const router = useRouter();
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AccountMode>("signin");

  const openSignIn = (): void => {
    setAuthMode("signin");
    setAuthModalOpen(true);
  };

  useEffect(() => {
    if (status === "ready" && needsOnboarding && !isLocal) {
      preloadCatalogSnapshot();
    }
  }, [isLocal, needsOnboarding, status]);

  if (status === "loading") {
    return (
      <AuthFrame>
        <p className="eyebrow">Placard</p>
        <h1 className="mt-3 font-serif text-4xl leading-none tracking-[-0.02em] text-ink">
          Opening the galleries…
        </h1>
      </AuthFrame>
    );
  }

  if (status === "error") {
    return (
      <AuthFrame>
        <p className="eyebrow">Sign-in paused</p>
        <h1 className="mt-3 font-serif text-4xl leading-[1.02] tracking-[-0.02em] text-ink">
          We couldn&apos;t open a guest pass.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Check your connection and Supabase settings, then try again.
        </p>
        <Button size="lg" className="mt-6 w-full" onClick={retry}>
          Try again
        </Button>
      </AuthFrame>
    );
  }

  if (needsOnboarding || !profile) {
    const normalized = handle.trim().toLowerCase();

    const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
      event.preventDefault();

      if (isSubmitting) {
        return;
      }

      if (!USERNAME_PATTERN.test(normalized)) {
        setFormError("Use 3–24 lowercase letters, numbers, dots, or underscores.");
        return;
      }

      if (!isLocal && password.length < 8) {
        setFormError("Use a password with at least 8 characters.");
        return;
      }

      setIsSubmitting(true);
      setFormError(null);

      try {
        if (isLocal) {
          await completeOnboarding(normalized);
        } else {
          await createAccount(normalized, password);
        }
        router.replace("/");
      } catch (error) {
        setFormError(
          error instanceof Error ? error.message : "Could not save that handle.",
        );
      } finally {
        setIsSubmitting(false);
      }
    };

    return (
      <AuthFrame>
        <p className="eyebrow">New collector</p>
        <h1 className="mt-3 font-serif text-[2.6rem] leading-[0.98] tracking-[-0.02em] text-ink">
          {isLocal ? "Choose a username." : "Create your account."}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          {isLocal
            ? "Please enter a username to start."
            : "Choose a username and password to start."}
        </p>

        <form onSubmit={(event) => { void handleSubmit(event); }} className="mt-6">
          <label htmlFor="onboarding-handle" className="text-xs font-medium text-ink">
            Username
          </label>
          <div className="mt-1.5 flex items-center rounded-lg border border-line px-3">
            <span className="text-sm text-muted">@</span>
            <input
              id="onboarding-handle"
              value={handle}
              onChange={(event) => {
                setHandle(event.target.value.toLowerCase());
                setFormError(null);
              }}
              minLength={MIN_USERNAME_LENGTH}
              maxLength={MAX_USERNAME_LENGTH}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="yourname"
              disabled={isSubmitting}
              className="h-11 w-full bg-transparent pl-1 text-sm text-ink placeholder:text-muted/60 focus-visible:outline-none"
            />
          </div>

          {!isLocal ? (
            <div className="mt-4">
              <label
                htmlFor="onboarding-password"
                className="text-xs font-medium text-ink"
              >
                Password
              </label>
              <input
                id="onboarding-password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFormError(null);
                }}
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                disabled={isSubmitting}
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-transparent px-3 text-sm text-ink placeholder:text-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>
          ) : null}

          {formError ? (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-trade-soft px-3 py-2.5 text-xs leading-relaxed text-trade"
            >
              {formError}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="mt-5 w-full" disabled={isSubmitting}>
            {isSubmitting
              ? isLocal
                ? "Opening…"
                : "Creating account…"
              : "Start collecting"}
          </Button>
        </form>

        {!isLocal ? (
          <button
            type="button"
            onClick={openSignIn}
            className="mt-4 w-full rounded-full py-2 text-xs font-medium text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
          >
            Already have an account? Sign in
          </button>
        ) : null}

        <AccountModal
          open={authModalOpen}
          mode={authMode}
          onClose={() => setAuthModalOpen(false)}
          onModeChange={setAuthMode}
        />
      </AuthFrame>
    );
  }

  return <>{children}</>;
}
