import "server-only";

import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/server/errors";
import type { FriendRequestResponse } from "@/types/api";

const FriendRequestResultSchema = z.object({
  friendship_id: z.string().uuid(),
  status: z.enum(["pending", "accepted"]),
  friend: z.object({
    id: z.string().uuid(),
    username: z.string(),
    friend_code: z.string(),
  }),
});

export async function sendFriendRequest(
  userId: string,
  query: string,
): Promise<FriendRequestResponse> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("send_friend_request", {
    p_user_id: userId,
    p_query: query.trim(),
  });

  if (error) {
    if (error.message.includes("PROFILE_NOT_FOUND")) {
      throw new ApiError(
        404,
        "PROFILE_NOT_FOUND",
        "No collector found with that username or friend code.",
      );
    }
    if (error.message.includes("CANNOT_FRIEND_SELF")) {
      throw new ApiError(
        400,
        "CANNOT_FRIEND_SELF",
        "That is your own friend code.",
      );
    }
    if (error.message.includes("FRIEND_REQUEST_BLOCKED")) {
      throw new ApiError(
        403,
        "FRIEND_REQUEST_BLOCKED",
        "A friend request cannot be sent to this collector.",
      );
    }

    console.error("Friend request failed:", error.message);
    throw new ApiError(
      500,
      "FRIEND_REQUEST_FAILED",
      "Could not send the friend request.",
    );
  }

  const parsed = FriendRequestResultSchema.safeParse(data);

  if (!parsed.success) {
    console.error("Friend request returned an unexpected shape.");
    throw new ApiError(
      500,
      "FRIEND_REQUEST_FAILED",
      "Could not send the friend request.",
    );
  }

  return {
    friendship_id: parsed.data.friendship_id,
    status: parsed.data.status,
    friend: {
      id: parsed.data.friend.id,
      username: parsed.data.friend.username,
      friendCode: parsed.data.friend.friend_code,
    },
  };
}
