import "server-only";

import { z } from "zod";

import { MAX_DAILY_CAPTURES } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/server/errors";

const CaptureAttemptResultSchema = z.object({
  allowed: z.boolean(),
  used: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
});

export interface CaptureRateLimitStatus {
  used: number;
  limit: number;
}

/**
 * Atomically records one capture attempt for the sliding 24-hour window.
 * Throws a 429 ApiError when the daily cap has been reached.
 */
export async function enforceCaptureRateLimit(
  userId: string,
): Promise<CaptureRateLimitStatus> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("consume_capture_attempt", {
    p_user_id: userId,
    p_limit: MAX_DAILY_CAPTURES,
  });

  if (error) {
    if (error.message.includes("PROFILE_NOT_FOUND")) {
      throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found.");
    }

    console.error("Capture rate limit check failed:", error.message);
    throw new ApiError(
      503,
      "RATE_LIMIT_UNAVAILABLE",
      "Could not verify your capture limit. Please try again.",
    );
  }

  const parsed = CaptureAttemptResultSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Unexpected capture rate limit response.");
    throw new ApiError(
      503,
      "RATE_LIMIT_UNAVAILABLE",
      "Could not verify your capture limit. Please try again.",
    );
  }

  if (!parsed.data.allowed) {
    throw new ApiError(
      429,
      "CAPTURE_LIMIT_REACHED",
      `Daily capture limit reached (${MAX_DAILY_CAPTURES}). Try again tomorrow.`,
    );
  }

  return { used: parsed.data.used, limit: parsed.data.limit };
}
