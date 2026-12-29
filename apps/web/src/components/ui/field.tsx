import { type ComponentProps, type ReactNode, useId } from 'react';
import { cn } from '@/lib/cn';

const control =
  'w-full rounded-control border bg-surface px-3 text-[0.9375rem] text-ink placeholder:text-muted disabled:opacity-60';

interface FieldProps {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
}

function useField({ error, hint }: Pick<FieldProps, 'error' | 'hint'>) {
  const id = useId();
  const describedBy = cn(hint && `${id}-hint`, error && `${id}-error`) || undefined;
  return {
    id,
    props: {
      id,
      'aria-invalid': error ? (true as const) : undefined,
      'aria-describedby': describedBy,
    },
  };
}

function Frame({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const border = (error?: string) => (error ? 'border-danger' : 'border-control');

export function Input({
  label,
  error,
  hint,
  optional,
  className,
  ...props
}: ComponentProps<'input'> & FieldProps) {
  const field = useField({ error, hint });
  return (
    <Frame id={field.id} {...{ label, error, hint, optional }} name={props.name}>
      <input
        className={cn(control, 'h-11', border(error), className)}
        {...field.props}
        {...props}
      />
    </Frame>
  );
}

export function Textarea({
  label,
  error,
  hint,
  optional,
  className,
  ...props
}: ComponentProps<'textarea'> & FieldProps) {
  const field = useField({ error, hint });
  return (
    <Frame id={field.id} {...{ label, error, hint, optional }} name={props.name}>
      <textarea
        rows={4}
        className={cn(control, 'py-2', border(error), className)}
        {...field.props}
        {...props}
      />
    </Frame>
  );
}

export function Select({
  label,
  error,
  hint,
  optional,
  className,
  ...props
}: ComponentProps<'select'> & FieldProps) {
  const field = useField({ error, hint });
  return (
    <Frame id={field.id} {...{ label, error, hint, optional }} name={props.name}>
      <select
        className={cn(control, 'h-11', border(error), className)}
        {...field.props}
        {...props}
      />
    </Frame>
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: ComponentProps<'input'> & { label: string }) {
  return (
    <label className={cn('flex min-h-11 items-center gap-3 text-[0.9375rem]', className)}>
      <input type="checkbox" className="size-5 accent-accent" {...props} />
      {label}
    </label>
  );
}
