import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { ErrorCode, ErrorResponse } from '@paperly/shared';
import type { Request, Response } from 'express';
import { AppError } from './errors.js';

const CODE_BY_STATUS: Record<number, ErrorCode> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'FILE_TOO_LARGE',
  422: 'VALIDATION_FAILED',
  429: 'RATE_LIMITED',
  503: 'SERVICE_UNAVAILABLE',
};

/** Converts every failure into the documented error body and never leaks internals. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const requestId = String(http.getRequest<Request>().id ?? '') || undefined;

    let status = 500;
    let code: ErrorCode = 'INTERNAL_ERROR';
    let message = 'Something went wrong on our side. Try again in a moment.';
    let details: ErrorResponse['error']['details'];

    if (exception instanceof AppError) {
      ({ code, message, details } = exception);
      status = exception.getStatus();
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = CODE_BY_STATUS[status] ?? (status < 500 ? 'BAD_REQUEST' : 'INTERNAL_ERROR');
      if (status === 429) message = 'Too many attempts. Wait a minute and try again.';
      else if (status === 413) message = 'That file is too large.';
      else if (status < 500) message = exception.message;
    } else if (isBodyParserError(exception)) {
      status = exception.status;
      code = CODE_BY_STATUS[status] ?? 'BAD_REQUEST';
      message = status === 413 ? 'The request is too large.' : 'The request could not be read.';
    }

    if (status >= 500) this.logger.error({ err: exception, requestId }, 'Unhandled request error');
    if (response.headersSent) {
      response.destroy();
      return;
    }
    const body: ErrorResponse = { error: { code, message, details, requestId } };
    response.status(status).json(body);
  }
}

function isBodyParserError(value: unknown): value is { status: number } {
  return (
    value instanceof Error &&
    'expose' in value &&
    'status' in value &&
    typeof value.status === 'number' &&
    value.status >= 400 &&
    value.status < 500
  );
}
