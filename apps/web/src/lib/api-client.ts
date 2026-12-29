import { ApiError, toApiError } from './api-error';

type Method = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Browser-side mutation. Resolves to the `data` of the response envelope. */
export async function send<T = void>(method: Method, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: body !== undefined && !isForm ? { 'content-type': 'application/json' } : undefined,
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'SERVICE_UNAVAILABLE', 'You seem to be offline. Check your connection.');
  }
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return ((await response.json()) as { data: T }).data;
}

export const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
