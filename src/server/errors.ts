import "server-only";

import type { ApiErrorBody } from "@/types/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function toErrorResponse(error: unknown): {
  status: number;
  body: ApiErrorBody;
} {
  if (error instanceof ApiError) {
    return {
      status: error.status,
      body: { error: error.message, code: error.code },
    };
  }

  console.error("Unhandled API error:", error);

  return {
    status: 500,
    body: {
      error: "Something went wrong. Please try again.",
      code: "INTERNAL_ERROR",
    },
  };
}

export function unauthenticatedError(): ApiError {
  return new ApiError(401, "UNAUTHENTICATED", "Sign in required.");
}
