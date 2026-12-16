import { NextResponse } from "next/server";
import { z } from "zod";

import { MAX_TRADE_ITEMS, MIN_TRADE_ITEMS } from "@/lib/constants";
import { requireUser } from "@/server/auth";
import { ApiError, toErrorResponse } from "@/server/errors";
import { createTrade } from "@/server/trade.service";

const CreateTradeSchema = z
  .object({
    receiverId: z.string().uuid(),
    offeredCardIds: z
      .array(z.string().uuid())
      .min(MIN_TRADE_ITEMS)
      .max(MAX_TRADE_ITEMS),
    requestedCardIds: z
      .array(z.string().uuid())
      .min(MIN_TRADE_ITEMS)
      .max(MAX_TRADE_ITEMS),
  })
  .refine(
    (value) => value.offeredCardIds.length === value.requestedCardIds.length,
    {
      message: "Trades must offer and request the same number of cards.",
      path: ["requestedCardIds"],
    },
  );

export async function POST(request: Request) {
  try {
    const user = await requireUser();

    let payload: unknown;

    try {
      payload = await request.json();
    } catch {
      throw new ApiError(400, "INVALID_JSON", "Send a valid JSON body.");
    }

    const parsed = CreateTradeSchema.safeParse(payload);

    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid trade.",
      );
    }

    const result = await createTrade(user.id, parsed.data);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
