import { NextResponse } from "next/server";
import { z } from "zod";

import { requireUser } from "@/server/auth";
import { ApiError, toErrorResponse } from "@/server/errors";
import { buyShopPack } from "@/server/pack.service";

const BuyPackSchema = z.object({
  packId: z.string().uuid(),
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

    const parsed = BuyPackSchema.safeParse(payload);

    if (!parsed.success) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid pack.");
    }

    const result = await buyShopPack(user.id, parsed.data.packId);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
