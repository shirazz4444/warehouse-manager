"use client";

import { useState } from "react";
import { callApi, type ApiResult } from "@/lib/apiClient";

// the loading/error/field-error state that every form and action button needs
export function useApiSubmit() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function run<T = unknown>(
    url: string,
    method: "POST" | "PATCH" | "PUT" | "DELETE",
    body?: unknown,
  ): Promise<ApiResult<T>> {
    setLoading(true);
    setError(null);
    setFieldErrors({});
    const result = await callApi<T>(url, method, body);
    if (!result.ok) {
      setError(result.message);
      setFieldErrors(result.details);
    }
    setLoading(false);
    return result;
  }

  function reset() {
    setError(null);
    setFieldErrors({});
  }

  // for problems found in the browser before anything is sent
  function fail(errors: Record<string, string[]>, message: string | null = null) {
    setError(message);
    setFieldErrors(errors);
  }

  const first = (field: string) => fieldErrors[field]?.[0];

  return { loading, error, fieldErrors, first, run, reset, fail };
}
