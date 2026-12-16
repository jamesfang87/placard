import { NextResponse } from "next/server";
import { z } from "zod";

import { requireUser } from "@/server/auth";
import { ApiError, toErrorResponse } from "@/server/errors";
import { recycleDuplicateCard } from "@/server/pack.service";

const CardIdSchema = z.string().uuid();

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const parsedId = CardIdSchema.safeParse(id);

    if (!parsedId.success) {
      throw new ApiError(400, "INVALID_CARD_ID", "Invalid card id.");
    }

    const result = await recycleDuplicateCard(user.id, parsedId.data);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
