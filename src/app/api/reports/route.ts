import { NextResponse } from "next/server";
import { z } from "zod";

import { requireUser } from "@/server/auth";
import { ApiError, toErrorResponse } from "@/server/errors";
import { submitReport } from "@/server/moderation.service";

const MIN_REASON_LENGTH = 3;
const MAX_REASON_LENGTH = 1000;

const ReportSchema = z
  .object({
    targetCardId: z.string().uuid().nullable().optional(),
    targetUserId: z.string().uuid().nullable().optional(),
    reason: z
      .string()
      .trim()
      .min(MIN_REASON_LENGTH)
      .max(MAX_REASON_LENGTH),
  })
  .refine((value) => Boolean(value.targetCardId || value.targetUserId), {
    message: "Choose a card or collector to report.",
    path: ["targetCardId"],
  });

export async function POST(request: Request) {
  try {
    const user = await requireUser();

    let payload: unknown;

    try {
      payload = await request.json();
    } catch {
      throw new ApiError(400, "INVALID_JSON", "Send a valid JSON body.");
    }

    const parsed = ReportSchema.safeParse(payload);

    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid report.",
      );
    }

    const result = await submitReport(user.id, {
      targetCardId: parsed.data.targetCardId ?? null,
      targetUserId: parsed.data.targetUserId ?? null,
      reason: parsed.data.reason,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
