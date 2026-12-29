import { type ErrorCode, errorResponseSchema } from '@paperly/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  const parsed = errorResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success)
    return new ApiError(
      response.status,
      'INTERNAL_ERROR',
      'Paperly could not be reached. Try again.',
    );
  const { code, message, details } = parsed.data.error;
  return new ApiError(
    response.status,
    code,
    message,
    Object.fromEntries((details ?? []).map((detail) => [detail.path, detail.message])),
  );
}
