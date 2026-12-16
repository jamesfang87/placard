import { NextResponse } from "next/server";
import { z } from "zod";

import { requireUser } from "@/server/auth";
import { ApiError, toErrorResponse } from "@/server/errors";
import { sendFriendRequest } from "@/server/friends.service";

const MIN_QUERY_LENGTH = 3;
const MAX_QUERY_LENGTH = 32;

const FriendRequestSchema = z.object({
  query: z.string().trim().min(MIN_QUERY_LENGTH).max(MAX_QUERY_LENGTH),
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

    const parsed = FriendRequestSchema.safeParse(payload);

    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Enter a username or friend code.",
      );
    }

    const result = await sendFriendRequest(user.id, parsed.data.query);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
