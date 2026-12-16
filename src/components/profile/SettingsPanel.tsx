"use client";

import { useState } from "react";

import {
  AccountModal,
  type AccountMode,
} from "@/components/profile/AccountModal";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGame } from "@/components/providers/GameProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { Button } from "@/components/ui/Button";
import { CONTACT_EMAIL, ISSUES_URL } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface SettingsPanelProps {
  className?: string;
}

export function SettingsPanel({ className }: SettingsPanelProps) {
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useGame();
  const { isAnonymous, isLocal, profile, signOut } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountMode, setAccountMode] = useState<AccountMode>("link");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const isDark = theme === "dark";

  const openAccount = (mode: AccountMode): void => {
    setAccountMode(mode);
    setAccountOpen(true);
  };

  const handleSignOut = async (): Promise<void> => {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);

    try {
      await signOut();
      showToast("Signed out. Starting a fresh guest pass.", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not sign out.",
        "error",
      );
      setIsSigningOut(false);
    }
  };

  return (
    <section
      aria-labelledby="settings-title"
      className={cn(
        "rounded-2xl border border-line bg-surface p-5 sm:p-6",
        className,
      )}
    >
      <h2
        id="settings-title"
        className="font-serif text-[1.6rem] leading-none tracking-[-0.02em] text-ink"
      >
        Settings &amp; privacy
      </h2>

      <div className="mt-4 divide-y divide-line border-t border-line">
        <div className="flex items-center gap-4 py-4">
          <div className="min-w-0 flex-1">
            <p
              id="theme-setting-label"
              className="text-[13px] font-medium text-ink"
            >
              Evening Vault
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Dark mode. Placard opens light by default.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-labelledby="theme-setting-label"
            onClick={toggleTheme}
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200",
              isDark ? "border-accent bg-accent" : "border-line-strong bg-transparent",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-0 top-1/2 size-[18px] -translate-y-1/2 rounded-full transition-transform duration-200",
                isDark
                  ? "translate-x-[21px] bg-[#111214]"
                  : "translate-x-[3px] bg-muted",
              )}
            />
          </button>
        </div>

        <div className="py-4">
          {isAnonymous ? (
            <>
              <p className="text-[13px] font-medium text-ink">
                You&apos;re collecting as a guest
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                This collection is tied to this browser. Clearing site data or
                switching devices will erase it unless you link it with a
                password for your username.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openAccount("link")}
                >
                  Link an account
                </Button>
                {!isLocal ? (
                  <button
                    type="button"
                    onClick={() => openAccount("signin")}
                    className="text-xs font-medium text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
                  >
                    Already have an account? Sign in
                  </button>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <p className="text-[13px] font-medium text-ink">
                Account linked
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Signed in as{" "}
                <span className="font-medium text-ink">
                  @{profile?.username ?? "collector"}
                </span>{" "}
                with your username and password. Your collection now follows
                this account across devices.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={isSigningOut}
                onClick={() => {
                  void handleSignOut();
                }}
              >
                {isSigningOut ? "Signing out…" : "Sign out"}
              </Button>
            </>
          )}
        </div>

        <div className="py-4">
          <p className="text-[13px] font-medium text-ink">
            Independent &amp; unaffiliated
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Placard is an independent open-source project. It is not affiliated
            with, endorsed by, or sponsored by The Metropolitan Museum of Art,
            the Art Institute of Chicago, or any other museum. Artwork images
            and records come from participating museums&apos; open-access
            programs.
          </p>
        </div>

        <div className="py-4">
          <p className="text-[13px] font-medium text-ink">
            Contact &amp; takedown
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
            >
              {CONTACT_EMAIL}
            </a>
            <a
              href={ISSUES_URL}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
            >
              GitHub Issues
            </a>
          </div>
        </div>
      </div>

      <AccountModal
        open={accountOpen}
        mode={accountMode}
        onClose={() => setAccountOpen(false)}
        onModeChange={setAccountMode}
        onSuccess={(message) => showToast(message, "success")}
      />
    </section>
  );
}
