import { z } from "zod";

const ApiErrorSchema = z.object({
  error: z.string(),
  code: z.string(),
});

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

async function toApiClientError(response: Response): Promise<ApiClientError> {
  let payload: unknown;

  try {
    payload = await response.json();
  } catch (error) {
    console.error("Could not parse error response:", error);
    return new ApiClientError(
      "Something went wrong. Please try again.",
      "INVALID_ERROR_RESPONSE",
      response.status,
    );
  }

  const parsed = ApiErrorSchema.safeParse(payload);

  if (!parsed.success) {
    return new ApiClientError(
      "Something went wrong. Please try again.",
      "INVALID_ERROR_RESPONSE",
      response.status,
    );
  }

  return new ApiClientError(
    parsed.data.error,
    parsed.data.code,
    response.status,
  );
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(url, init);
  } catch (error) {
    console.error("Network request failed:", error);
    throw new ApiClientError(
      "You appear to be offline. Check your connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  }

  if (!response.ok) {
    throw await toApiClientError(response);
  }

  try {
    return (await response.json()) as T;
  } catch (error) {
    console.error("Could not parse API response:", error);
    throw new ApiClientError(
      "Unexpected server response. Please try again.",
      "INVALID_RESPONSE",
      response.status,
    );
  }
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function postFormData<T>(url: string, body: FormData): Promise<T> {
  return request<T>(url, { method: "POST", body });
}
