'use client';

import {
  emailOnlySchema,
  loginSchema,
  type MessageResponse,
  PASSWORD_MIN_LENGTH,
  registerSchema,
  resetPasswordSchema,
} from '@paperly/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { Input } from '@/components/ui/field';
import { messageOf, send } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { useApiForm } from '@/lib/use-api-form';

const passwordHint = `At least ${PASSWORD_MIN_LENGTH} characters. A few unrelated words work well.`;

function FormPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-bold">{title}</h1>
      {children}
    </div>
  );
}

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: loginSchema,
    submit: async (values) => {
      await send('POST', '/auth/login', values);
      router.replace(next);
      router.refresh();
    },
  });
  const unverified = formError instanceof ApiError && formError.code === 'EMAIL_NOT_VERIFIED';
  return (
    <FormPage title="Sign in">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && (
          <Notice tone="danger">
            <p>{formError.message}</p>
            {unverified && (
              <Link href="/verify-email" className="font-semibold underline">
                Send a new confirmation link
              </Link>
            )}
          </Notice>
        )}
        <Input label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
        />
        <Button type="submit" loading={pending} className="w-full">
          Sign in
        </Button>
      </form>
      <p className="flex justify-between text-sm">
        <Link href="/forgot-password" className="link">
          Forgot password?
        </Link>
        <Link href="/register" className="link">
          Create an account
        </Link>
      </p>
    </FormPage>
  );
}

export function RegisterForm() {
  const [message, setMessage] = useState('');
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: registerSchema,
    submit: async (values) =>
      setMessage((await send<MessageResponse>('POST', '/auth/register', values)).message),
  });
  if (message)
    return (
      <FormPage title="Check your inbox">
        <p>{message}</p>
        <p className="text-sm text-muted">
          Nothing after a few minutes? Look in your spam folder or{' '}
          <Link href="/verify-email" className="link">
            request another link
          </Link>
          .
        </p>
      </FormPage>
    );
  return (
    <FormPage title="Create an account">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <Notice tone="danger">{formError.message}</Notice>}
        <Input label="Name" name="displayName" autoComplete="name" error={errors.displayName} />
        <Input label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint={passwordHint}
          error={errors.password}
        />
        <Button type="submit" loading={pending} className="w-full">
          Create account
        </Button>
        <p className="text-sm text-muted">
          By creating an account you accept the{' '}
          <Link href="/terms" className="link">
            terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="link">
            privacy policy
          </Link>
          .
        </p>
      </form>
      <p className="text-sm">
        Already registered?{' '}
        <Link href="/sign-in" className="link">
          Sign in
        </Link>
      </p>
    </FormPage>
  );
}

/** One email field, used to request a verification or a reset link. */
export function EmailRequestForm({
  title,
  intro,
  endpoint,
  action,
}: {
  title: string;
  intro: string;
  endpoint: '/auth/forgot-password' | '/auth/resend-verification';
  action: string;
}) {
  const [message, setMessage] = useState('');
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: emailOnlySchema,
    submit: async (values) =>
      setMessage((await send<MessageResponse>('POST', endpoint, values)).message),
  });
  return (
    <FormPage title={title}>
      <p className="text-muted">{intro}</p>
      {message && <Notice tone="success">{message}</Notice>}
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <Notice tone="danger">{formError.message}</Notice>}
        <Input label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Button type="submit" loading={pending} className="w-full">
          {action}
        </Button>
      </form>
    </FormPage>
  );
}

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

/** Reads the emailed token from the URL fragment, which browsers never send to a server. */
function useFragmentToken(): string | null {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => null,
  );
  return hash === null ? null : (new URLSearchParams(hash.slice(1)).get('token') ?? '');
}

export function VerifyEmail() {
  const token = useFragmentToken();
  const [state, setState] = useState<'idle' | 'pending' | 'done'>('idle');
  const [error, setError] = useState('');

  if (token === null) return null;
  if (!token)
    return (
      <EmailRequestForm
        title="Confirm your email"
        intro="Enter the address you registered with and we will send a new confirmation link."
        endpoint="/auth/resend-verification"
        action="Send link"
      />
    );
  if (state === 'done')
    return (
      <FormPage title="Email confirmed">
        <p>Your account is ready.</p>
        <ButtonLink href="/sign-in">Sign in</ButtonLink>
      </FormPage>
    );

  async function confirm() {
    setState('pending');
    setError('');
    try {
      await send('POST', '/auth/verify-email', { token });
      setState('done');
    } catch (cause) {
      setError(messageOf(cause));
      setState('idle');
    }
  }
  return (
    <FormPage title="Confirm your email">
      <p className="text-muted">One more step to activate your account.</p>
      {error && (
        <Notice tone="danger">
          <p>{error}</p>
          <a href="/verify-email" className="font-semibold underline">
            Request a new link
          </a>
        </Notice>
      )}
      <Button onClick={confirm} loading={state === 'pending'}>
        Confirm email address
      </Button>
    </FormPage>
  );
}

export function ResetPasswordForm() {
  const token = useFragmentToken();
  const [done, setDone] = useState(false);
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: resetPasswordSchema,
    read: (form) => ({ token, password: form.get('password') }),
    submit: async (values) => {
      await send('POST', '/auth/reset-password', values);
      setDone(true);
    },
  });
  if (token === null) return null;
  if (done)
    return (
      <FormPage title="Password changed">
        <p>You have been signed out on every device. Sign in with your new password.</p>
        <ButtonLink href="/sign-in">Sign in</ButtonLink>
      </FormPage>
    );
  const problem = formError?.message ?? errors.token;
  return (
    <FormPage title="Choose a new password">
      {(problem || !token) && (
        <Notice tone="danger">
          <p>{problem ?? 'This page needs the link from your email.'}</p>
          <Link href="/forgot-password" className="font-semibold underline">
            Request a new link
          </Link>
        </Notice>
      )}
      {token && (
        <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint={passwordHint}
            error={errors.password}
          />
          <Button type="submit" loading={pending} className="w-full">
            Change password
          </Button>
        </form>
      )}
    </FormPage>
  );
}
