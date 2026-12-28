import type { z } from "zod";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// the first value of every param that isn't empty, as plain strings
export function flattenParams(
  raw: Record<string, string | string[] | undefined>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(raw).flatMap(([key, value]) => {
      const v = Array.isArray(value) ? value[0] : value;
      return v ? [[key, v]] : [];
    }),
  );
}

// reads a list page's filters from the URL; bad values fall back to the defaults instead of failing the page
// params are the filters as plain strings without the page number, for building pagination links
export async function readFilters<S extends z.ZodType>(schema: S, searchParams: SearchParams) {
  const input = flattenParams(await searchParams);
  const parsed = schema.safeParse(input);
  const filters = (parsed.success ? parsed.data : schema.parse({})) as z.output<S>;
  const { page: _page, ...params } = input;
  void _page;
  return { filters, params, input };
}
