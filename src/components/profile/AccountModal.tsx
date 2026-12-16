"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { isValidUsername, normalizeUsernameInput } from "@/lib/account";

export type AccountMode = "link" | "signin";

interface AccountModalProps {
  open: boolean;
  mode: AccountMode;
  onClose: () => void;
  onModeChange?: (mode: AccountMode) => void;
  onSuccess?: (message: string) => void;
}

const MIN_PASSWORD_LENGTH = 8;

interface AccountFormProps {
  mode: AccountMode;
  onClose: () => void;
  onModeChange?: (mode: AccountMode) => void;
  onSuccess?: (message: string) => void;
}

function AccountForm({
  mode,
  onClose,
  onModeChange,
  onSuccess,
}: AccountFormProps) {
  const { linkAccount, signIn, profile } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isLink = mode === "link";
  const linkedUsername = profile?.username ?? "";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const normalizedUsername = isLink
      ? linkedUsername
      : normalizeUsernameInput(username);

    if (!isLink && !isValidUsername(normalizedUsername)) {
      setErrorMessage("Use 3–24 lowercase letters, numbers, dots, or underscores.");
      return;
    }

    if (isLink && password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Use a password with at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (!password) {
      setErrorMessage("Enter your password.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isLink) {
        await linkAccount(password);
        onSuccess?.(
          `Account linked. Sign in as @${normalizedUsername} with your password on any device.`,
        );
        onClose();
        return;
      }

      await signIn(normalizedUsername, password);
      onSuccess?.("Signed in. Welcome back.");
      onClose();
      router.replace("/");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not complete that request.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
      className="px-6 pb-6 sm:px-7 sm:pb-7"
    >
      <p className="mt-1 text-sm leading-relaxed text-muted">
        {isLink
          ? `Choose a password for @${linkedUsername}. You'll sign in with your username and password on any device — no email needed.`
          : "Sign in with your username and password to return to your collection."}
      </p>

      <div className="mt-5">
        <label htmlFor="account-username" className="text-xs font-medium text-ink">
          Username
        </label>
        <div className="mt-1.5 flex items-center rounded-lg border border-line px-3">
          <span className="text-sm text-muted">@</span>
          <input
            id="account-username"
            type="text"
            value={isLink ? linkedUsername : username}
            onChange={(event) => {
              setUsername(event.target.value.toLowerCase());
              setErrorMessage(null);
            }}
            readOnly={isLink}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="yourname"
            disabled={isSubmitting}
            className="h-11 w-full bg-transparent pl-1 text-sm text-ink placeholder:text-muted/60 focus-visible:outline-none read-only:text-muted"
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="account-password" className="text-xs font-medium text-ink">
          Password
        </label>
        <input
          id="account-password"
          type="password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrorMessage(null);
          }}
          autoComplete={isLink ? "new-password" : "current-password"}
          minLength={isLink ? MIN_PASSWORD_LENGTH : 1}
          placeholder={isLink ? "At least 8 characters" : "Your password"}
          disabled={isSubmitting}
          className="mt-1.5 h-11 w-full rounded-lg border border-line bg-transparent px-3 text-sm text-ink placeholder:text-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
      </div>

      {errorMessage ? (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-trade-soft px-3 py-2.5 text-xs leading-relaxed text-trade"
        >
          {errorMessage}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="mt-5 w-full" disabled={isSubmitting}>
        {isSubmitting
          ? isLink
            ? "Linking…"
            : "Signing in…"
          : isLink
            ? "Link account"
            : "Sign in"}
      </Button>

      {onModeChange ? (
        <button
          type="button"
          onClick={() => onModeChange(isLink ? "signin" : "link")}
          disabled={isSubmitting}
          className="mt-3 w-full rounded-full py-2 text-xs font-medium text-muted transition-colors hover:text-ink disabled:opacity-40"
        >
          {isLink
            ? "Already have an account? Sign in"
            : "Need to link this guest pass? Link an account"}
        </button>
      ) : null}
    </form>
  );
}

export function AccountModal({
  open,
  mode,
  onClose,
  onModeChange,
  onSuccess,
}: AccountModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={mode === "link" ? "Account" : "Welcome back"}
      title={mode === "link" ? "Link your account" : "Sign in"}
    >
      <AccountForm
        key={mode}
        mode={mode}
        onClose={onClose}
        onModeChange={onModeChange}
        onSuccess={onSuccess}
      />
    </Modal>
  );
}
