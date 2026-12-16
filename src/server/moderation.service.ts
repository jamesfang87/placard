import "server-only";

import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/server/errors";
import type { BlockResponse, ReportResponse } from "@/types/api";

const ReportRowSchema = z.object({ id: z.string().uuid() });
const BlockResultSchema = z.object({
  friendship_id: z.string().uuid(),
  blocked_user_id: z.string().uuid(),
});
const FOREIGN_KEY_VIOLATION = "23503";

export interface SubmitReportInput {
  targetCardId: string | null;
  targetUserId: string | null;
  reason: string;
}

export async function submitReport(
  reporterId: string,
  input: SubmitReportInput,
): Promise<ReportResponse> {
  if (!input.targetCardId && !input.targetUserId) {
    throw new ApiError(
      400,
      "REPORT_TARGET_REQUIRED",
      "Choose a card or collector to report.",
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .insert({
      reporter_id: reporterId,
      target_card_id: input.targetCardId,
      target_user_id: input.targetUserId,
      reason: input.reason.trim(),
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === FOREIGN_KEY_VIOLATION) {
      throw new ApiError(
        404,
        "REPORT_TARGET_NOT_FOUND",
        "The reported card or collector no longer exists.",
      );
    }

    console.error("Report submission failed:", error.message);
    throw new ApiError(500, "REPORT_FAILED", "Could not submit the report.");
  }

  const parsed = ReportRowSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Report submission returned an unexpected shape.");
    throw new ApiError(500, "REPORT_FAILED", "Could not submit the report.");
  }

  return { report_id: parsed.data.id };
}

export async function blockUser(
  blockerId: string,
  targetUserId: string,
): Promise<BlockResponse> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("block_user", {
    p_blocker_id: blockerId,
    p_blocked_id: targetUserId,
  });

  if (error) {
    if (error.message.includes("CANNOT_BLOCK_SELF")) {
      throw new ApiError(400, "CANNOT_BLOCK_SELF", "You cannot block yourself.");
    }
    if (error.message.includes("PROFILE_NOT_FOUND")) {
      throw new ApiError(404, "PROFILE_NOT_FOUND", "Collector not found.");
    }

    console.error("Blocking user failed:", error.message);
    throw new ApiError(500, "BLOCK_FAILED", "Could not block this collector.");
  }

  const parsed = BlockResultSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Blocking user returned an unexpected shape.");
    throw new ApiError(500, "BLOCK_FAILED", "Could not block this collector.");
  }

  return { blocked_user_id: parsed.data.blocked_user_id };
}
