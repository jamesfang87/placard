import { NextResponse } from "next/server";
import { z } from "zod";

import { requireUser } from "@/server/auth";
import { ApiError, toErrorResponse } from "@/server/errors";
import { declineTrade } from "@/server/trade.service";

const TradeIdSchema = z.string().uuid();

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const parsedId = TradeIdSchema.safeParse(id);

    if (!parsedId.success) {
      throw new ApiError(400, "INVALID_TRADE_ID", "Invalid trade id.");
    }

    const result = await declineTrade(user.id, parsedId.data);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
