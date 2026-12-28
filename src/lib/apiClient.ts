import type { ApiResponse } from "@/lib/apiResponse";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; details: Record<string, string[]> };

// calls one of our API routes from a client component; it never throws, a network failure is just another failed result
export async function callApi<T = unknown>(
  url: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    const json: ApiResponse<T> = await res.json();
    if (!json.success) {
      return { ok: false, message: json.error.message, details: json.error.details ?? {} };
    }
    return { ok: true, data: json.data };
  } catch {
    return { ok: false, message: "Could not reach the server. Please try again.", details: {} };
  }
}
