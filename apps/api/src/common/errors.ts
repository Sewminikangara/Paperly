import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorCode } from '@paperly/shared';

/** The only exception type application code throws on purpose. */
export class AppError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ErrorCode,
    message: string,
    readonly details?: { path: string; message: string }[],
  ) {
    super(message, status);
  }
}

export const notFound = (what: string) =>
  new AppError(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} was not found.`);
export const conflict = (message: string, code: ErrorCode = 'CONFLICT') =>
  new AppError(HttpStatus.CONFLICT, code, message);
export const forbidden = (message = 'You do not have permission to do that.') =>
  new AppError(HttpStatus.FORBIDDEN, 'FORBIDDEN', message);
export const invalidField = (path: string, message: string) =>
  new AppError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'VALIDATION_FAILED',
    'Check the highlighted fields.',
    [{ path, message }],
  );

interface PgError {
  code?: string;
  constraint?: string;
}
/** Returns the PostgreSQL error behind a TypeORM QueryFailedError, if any. */
export function pgError(error: unknown): PgError | undefined {
  if (typeof error !== 'object' || error === null || !('driverError' in error)) return undefined;
  return error.driverError as PgError;
}
export const isUniqueViolation = (error: unknown, constraint?: string) => {
  const pg = pgError(error);
  return pg?.code === '23505' && (!constraint || pg.constraint === constraint);
};
export const isForeignKeyViolation = (error: unknown) =>
  ['23503', '23001'].includes(pgError(error)?.code ?? '');
