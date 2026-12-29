import { applyDecorators, HttpCode, SetMetadata } from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiExtension,
  ApiOperation,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';
import { errorResponseSchema, pageMetaSchema, type PermissionKey } from '@paperly/shared';
import { z } from 'zod';

export const ACCESS_KEY = 'paperly:access';
/** 'public' and 'authenticated', or the permissions of which the caller needs at least one. */
export type AccessRule = 'public' | 'authenticated' | readonly PermissionKey[];

interface EndpointOptions {
  summary: string;
  access: AccessRule;
  body?: z.ZodType;
  query?: z.ZodObject;
  /** Schema of `data` in the response envelope. Omit for 204 responses. */
  response?: z.ZodType;
  paginated?: boolean;
  status?: number;
}

type OpenApiSchema =
  NonNullable<Parameters<typeof ApiBody>[0]> extends infer O
    ? O extends { schema: infer S }
      ? S
      : never
    : never;

export function toOpenApi(schema: z.ZodType, io: 'input' | 'output'): OpenApiSchema {
  const json = z.toJSONSchema(schema, { target: 'openapi-3.0', io, unrepresentable: 'any' });
  return json as unknown as OpenApiSchema;
}

/**
 * Declares a route's access rule and its documentation together, so neither can be forgotten.
 * The auth guard rejects any route that lacks this metadata.
 */
export function Endpoint(options: EndpointOptions): MethodDecorator {
  const status = options.status ?? (options.response ? 200 : 204);
  const envelope =
    options.response &&
    (options.paginated
      ? z.object({ data: z.array(options.response), meta: pageMetaSchema })
      : z.object({ data: options.response }));

  const decorators: (MethodDecorator & Partial<ClassDecorator>)[] = [
    SetMetadata(ACCESS_KEY, options.access),
    HttpCode(status),
    ApiOperation({ summary: options.summary }),
    ApiExtension('x-access', options.access),
    ApiResponse({
      status,
      description: envelope ? 'Success' : 'Success, no content',
      ...(envelope && { schema: toOpenApi(envelope, 'output') }),
    }),
    ApiResponse({
      status: '4XX',
      description: 'Error',
      schema: toOpenApi(errorResponseSchema, 'output'),
    }),
  ];
  if (options.access !== 'public') decorators.push(ApiCookieAuth());
  if (options.body) decorators.push(ApiBody({ schema: toOpenApi(options.body, 'input') }));
  for (const [name, field] of Object.entries(options.query?.shape ?? {})) {
    decorators.push(
      ApiQuery({
        name,
        required: !(field as z.ZodType).safeParse(undefined).success,
        schema: toOpenApi(field as z.ZodType, 'input') as never,
      }),
    );
  }
  return applyDecorators(...(decorators as MethodDecorator[]));
}
