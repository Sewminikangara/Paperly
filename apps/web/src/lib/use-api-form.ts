'use client';

import { type FormEvent, useState } from 'react';
import type { z } from 'zod';
import { messageOf } from './api-client';
import { ApiError } from './api-error';

interface Options<S extends z.ZodType> {
  schema: S;
  /** Converts form fields into schema input. Defaults to the raw text values. */
  read?: (form: FormData) => unknown;
  submit: (values: z.output<S>) => Promise<unknown>;
}

/**
 * Validates with the same schema as the API, then shows API field errors in the same place.
 * Errors that belong to no visible field end up in `formError`.
 */
export function useApiForm<S extends z.ZodType>({ schema, read, submit }: Options<S>) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<ApiError | Error | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const show = (fields: Record<string, string>) => {
      setErrors(fields);
      const first = Object.keys(fields)[0];
      const control = first ? form.elements.namedItem(first) : null;
      if (control instanceof HTMLElement) control.focus();
    };

    setFormError(null);
    const data = new FormData(form);
    const parsed = schema.safeParse(read ? read(data) : Object.fromEntries(data));
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) fields[issue.path.join('.')] ??= issue.message;
      show(fields);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await submit(parsed.data);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length) show(error.fields);
      else setFormError(error instanceof ApiError ? error : new Error(messageOf(error)));
    } finally {
      setPending(false);
    }
  }

  return { onSubmit, errors, formError, pending };
}
