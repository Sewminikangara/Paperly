import type { z } from 'zod';

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads query parameters against a schema, dropping blank or invalid values instead of failing. */
export async function readParams<T extends z.ZodObject>(
  schema: T,
  searchParams: SearchParams,
): Promise<z.output<T>> {
  const raw = await searchParams;
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first?.trim() && key in schema.shape) values[key] = first;
  }
  const result = schema.safeParse(values);
  if (result.success) return result.data;
  for (const issue of result.error.issues) delete values[String(issue.path[0])];
  return schema.parse(values);
}

export function toQueryString(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Only allows same-site paths, so `next` cannot redirect to another website. */
export function safeNext(value: string | string[] | undefined): string {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path) return '/dashboard';
  const base = 'http://paperly.invalid';
  try {
    const url = new URL(path, base);
    return path.startsWith('/') && url.origin === base ? url.pathname + url.search : '/dashboard';
  } catch {
    return '/dashboard';
  }
}
