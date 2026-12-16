import { NextResponse } from "next/server";
import { z } from "zod";

import { linkAnonymousAccount } from "@/server/account.service";
import { requireUser } from "@/server/auth";
import { ApiError, toErrorResponse } from "@/server/errors";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

const LinkAccountSchema = z.object({
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH)
    .max(MAX_PASSWORD_LENGTH),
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

    const parsed = LinkAccountSchema.safeParse(payload);

    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Use a password with at least 8 characters.",
      );
    }

    const result = await linkAnonymousAccount(user, parsed.data.password);

    const response = NextResponse.json(result, { status: 200 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    const response = NextResponse.json(body, { status });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}
