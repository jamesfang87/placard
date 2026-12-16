import { NextResponse } from "next/server";

import { requireUser } from "@/server/auth";
import { toErrorResponse } from "@/server/errors";
import { openDailyPack } from "@/server/pack.service";

export async function POST() {
  try {
    const user = await requireUser();
    const result = await openDailyPack(user.id);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    return NextResponse.json(body, { status });
  }
}
