import "server-only";

import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/server/errors";
import type {
  AcceptTradeResponse,
  CreateTradeResponse,
  DeclineTradeResponse,
} from "@/types/api";

const CreateTradeResultSchema = z.object({
  trade_id: z.string().uuid(),
  status: z.literal("pending"),
  cards_per_side: z.number().int().min(1).max(3),
});

const AcceptTradeResultSchema = z.object({
  trade_id: z.string().uuid(),
  status: z.literal("accepted"),
  cards_swapped: z.number().int().positive(),
});

export interface CreateTradeInput {
  receiverId: string;
  offeredCardIds: string[];
  requestedCardIds: string[];
}

function mapTradeRpcError(message: string, fallbackCode: string): ApiError {
  if (message.includes("INVALID_TRADE_PARTIES")) {
    return new ApiError(400, "INVALID_TRADE_PARTIES", "Choose another collector.");
  }
  if (message.includes("INVALID_TRADE_SIZE")) {
    return new ApiError(
      400,
      "INVALID_TRADE_SIZE",
      "Trades must be 1-for-1 up to 3-for-3.",
    );
  }
  if (
    message.includes("INVALID_TRADE_ITEM") ||
    message.includes("DUPLICATE_TRADE_ITEM")
  ) {
    return new ApiError(
      400,
      "INVALID_TRADE_ITEM",
      "Each card can appear only once in a trade.",
    );
  }
  if (message.includes("PROFILE_NOT_FOUND")) {
    return new ApiError(404, "PROFILE_NOT_FOUND", "Collector not found.");
  }
  if (message.includes("TRADE_BLOCKED")) {
    return new ApiError(
      403,
      "TRADE_BLOCKED",
      "Trading is unavailable with this collector.",
    );
  }
  if (
    message.includes("OFFERED_CARD_UNAVAILABLE") ||
    message.includes("REQUESTED_CARD_UNAVAILABLE")
  ) {
    return new ApiError(
      409,
      "CARD_UNAVAILABLE",
      "One of these cards is no longer available for trade.",
    );
  }
  if (message.includes("TRADE_NOT_FOUND")) {
    return new ApiError(404, "TRADE_NOT_FOUND", "Trade not found.");
  }
  if (message.includes("TRADE_NOT_PENDING")) {
    return new ApiError(
      409,
      "TRADE_NOT_PENDING",
      "This trade is no longer pending.",
    );
  }
  if (message.includes("NOT_TRADE_RECEIVER")) {
    return new ApiError(
      403,
      "NOT_TRADE_RECEIVER",
      "Only the receiver can accept this trade.",
    );
  }
  if (
    message.includes("CARD_MISSING") ||
    message.includes("CARD_OWNERSHIP_CHANGED")
  ) {
    return new ApiError(
      409,
      "CARD_OWNERSHIP_CHANGED",
      "One of the cards changed hands. Refresh and try again.",
    );
  }

  return new ApiError(
    500,
    fallbackCode,
    "Could not complete the trade. Please try again.",
  );
}

export async function createTrade(
  senderId: string,
  input: CreateTradeInput,
): Promise<CreateTradeResponse> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("create_trade", {
    p_sender_id: senderId,
    p_receiver_id: input.receiverId,
    p_offered_card_ids: input.offeredCardIds,
    p_requested_card_ids: input.requestedCardIds,
  });

  if (error) {
    if (error.message.includes("INVALID_TRADE")) {
      throw mapTradeRpcError(error.message, "TRADE_CREATE_FAILED");
    }

    console.error("Trade creation failed:", error.message);
    throw mapTradeRpcError(error.message, "TRADE_CREATE_FAILED");
  }

  const parsed = CreateTradeResultSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Trade creation returned an unexpected shape.");
    throw new ApiError(500, "TRADE_CREATE_FAILED", "Could not create the trade.");
  }

  return {
    trade_id: parsed.data.trade_id,
    status: parsed.data.status,
    cards_per_side: parsed.data.cards_per_side,
  };
}

export async function acceptTrade(
  actorId: string,
  tradeId: string,
): Promise<AcceptTradeResponse> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("execute_trade", {
    p_trade_id: tradeId,
    p_actor_id: actorId,
  });

  if (error) {
    const mapped = mapTradeRpcError(error.message, "TRADE_ACCEPT_FAILED");

    if (mapped.status >= 500) {
      console.error("Trade acceptance failed:", error.message);
    }

    throw mapped;
  }

  const parsed = AcceptTradeResultSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Trade acceptance returned an unexpected shape.");
    throw new ApiError(
      500,
      "TRADE_ACCEPT_FAILED",
      "Could not accept the trade.",
    );
  }

  return parsed.data;
}

export async function declineTrade(
  actorId: string,
  tradeId: string,
): Promise<DeclineTradeResponse> {
  const admin = createAdminClient();
  const { data: trade, error: lookupError } = await admin
    .from("trades")
    .select("id, sender_id, receiver_id, status")
    .eq("id", tradeId)
    .maybeSingle();

  if (lookupError) {
    console.error("Trade lookup failed:", lookupError.message);
    throw new ApiError(500, "TRADE_DECLINE_FAILED", "Could not update the trade.");
  }

  if (!trade) {
    throw new ApiError(404, "TRADE_NOT_FOUND", "Trade not found.");
  }

  if (trade.status !== "pending") {
    throw new ApiError(
      409,
      "TRADE_NOT_PENDING",
      "This trade is no longer pending.",
    );
  }

  let nextStatus: DeclineTradeResponse["status"];

  if (trade.receiver_id === actorId) {
    nextStatus = "declined";
  } else if (trade.sender_id === actorId) {
    nextStatus = "cancelled";
  } else {
    throw new ApiError(
      403,
      "NOT_TRADE_PARTICIPANT",
      "You are not part of this trade.",
    );
  }

  const { data: updated, error: updateError } = await admin
    .from("trades")
    .update({ status: nextStatus })
    .eq("id", tradeId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Trade decline failed:", updateError.message);
    throw new ApiError(500, "TRADE_DECLINE_FAILED", "Could not update the trade.");
  }

  if (!updated) {
    throw new ApiError(
      409,
      "TRADE_NOT_PENDING",
      "This trade is no longer pending.",
    );
  }

  return { trade_id: tradeId, status: nextStatus };
}
