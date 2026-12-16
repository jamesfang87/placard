import "server-only";

import type { User } from "@supabase/supabase-js";
import { z } from "zod";

import { usernameToLoginEmail } from "@/lib/account";
import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/server/errors";
import type { LinkAccountResponse } from "@/types/api";

const ProfileUsernameSchema = z.object({
  username: z.string().regex(/^[a-z0-9_.]{3,24}$/),
});

const UpdatedUserSchema = z.object({
  id: z.string().uuid(),
  is_anonymous: z.boolean().optional(),
});

function describeLinkError(error: {
  code?: string;
  message: string;
}): ApiError {
  const message = error.message.toLowerCase();

  if (
    error.code === "email_exists" ||
    error.code === "user_already_exists" ||
    message.includes("already been registered") ||
    message.includes("already exists")
  ) {
    return new ApiError(
      409,
      "USERNAME_TAKEN",
      "That username is already linked to another account. Sign in instead.",
    );
  }

  if (error.code === "weak_password" || message.includes("password")) {
    return new ApiError(
      400,
      "WEAK_PASSWORD",
      "Use a stronger password with at least 8 characters.",
    );
  }

  if (error.code === "email_address_invalid") {
    return new ApiError(
      400,
      "INVALID_USERNAME",
      "That username cannot be used for sign-in.",
    );
  }

  if (error.code === "over_request_rate_limit") {
    return new ApiError(
      429,
      "RATE_LIMITED",
      "Too many attempts. Wait a moment and try again.",
    );
  }

  console.error("Account link failed with code:", error.code ?? "unknown");
  return new ApiError(
    500,
    "ACCOUNT_LINK_FAILED",
    "Could not link your account. Try again.",
  );
}

export async function linkAnonymousAccount(
  user: User,
  password: string,
): Promise<LinkAccountResponse> {
  if (!user.is_anonymous) {
    throw new ApiError(
      409,
      "ACCOUNT_ALREADY_LINKED",
      "This account is already linked. Sign in with your username and password.",
    );
  }

  const admin = createAdminClient();
  const { data: profileData, error: profileError } = await admin
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Account link profile lookup failed:", profileError.code);
    throw new ApiError(
      500,
      "ACCOUNT_LINK_FAILED",
      "Could not load your collector profile. Try again.",
    );
  }

  const profile = ProfileUsernameSchema.safeParse(profileData);

  if (!profile.success) {
    throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found.");
  }

  const { data, error } = await admin.auth.admin.updateUserById(user.id, {
    email: usernameToLoginEmail(profile.data.username),
    password,
    email_confirm: true,
  });

  if (error) {
    throw describeLinkError(error);
  }

  const parsed = UpdatedUserSchema.safeParse(data.user);

  if (!parsed.success || parsed.data.is_anonymous === true) {
    console.error("Account link returned an unexpected user shape.");
    throw new ApiError(
      500,
      "ACCOUNT_LINK_FAILED",
      "Could not finish linking your account. Try again.",
    );
  }

  return { username: profile.data.username, linked: true };
}
