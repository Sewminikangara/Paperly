import 'server-only';
import type { Paginated } from '@paperly/shared';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ApiError, toApiError } from './api-error';

const API_URL = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';

type Query = Record<string, string | number | boolean | undefined>;

async function request(path: string, query: Query = {}): Promise<unknown> {
  const incoming = await headers();
  const url = new URL(`/api/v1${path}`, API_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }
  // Pass on the visitor's session and address so permissions and rate limits apply to them.
  const forwarded = new Headers();
  for (const name of ['cookie', 'x-forwarded-for', 'user-agent']) {
    const value = incoming.get(name);
    if (value) forwarded.set(name, value);
  }
  let response: Response;
  try {
    response = await fetch(url, {
      headers: forwarded,
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch (cause) {
    throw new Error('The Paperly API is unreachable', { cause });
  }
  if (!response.ok) throw await toApiError(response);
  return response.json();
}

export async function getData<T>(path: string, query?: Query): Promise<T> {
  return ((await request(path, query)) as { data: T }).data;
}

export async function getPage<T>(path: string, query?: Query): Promise<Paginated<T>> {
  return (await request(path, query)) as Paginated<T>;
}

/** Renders the not-found page when the API answers 404 or rejects the identifier. */
export async function getDataOr404<T>(path: string): Promise<T> {
  try {
    return await getData<T>(path);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) notFound();
    throw error;
  }
}
