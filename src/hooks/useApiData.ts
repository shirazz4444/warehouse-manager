"use client";

import { useEffect, useState } from "react";
import type { ApiResponse } from "@/lib/apiResponse";

type Result<T> = { url: string; data: T | null; error: string | null };

// loads data from one of our API routes whenever the url changes; pass null to skip loading (e.g. while a search box is empty)
export function useApiData<T>(url: string | null) {
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;

    fetch(url)
      .then((res) => res.json())
      .then((body: ApiResponse<T>) => {
        if (cancelled) return;
        setResult(
          body.success
            ? { url, data: body.data, error: null }
            : { url, data: null, error: body.error.message },
        );
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ url, data: null, error: "Could not reach the server. Please try again." });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  // a result only counts while it belongs to the current url
  const current = url !== null && result?.url === url ? result : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: url !== null && current === null,
  };
}
