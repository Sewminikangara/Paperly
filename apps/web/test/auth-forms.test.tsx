import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  RegisterForm,
  ResetPasswordForm,
  SignInForm,
  VerifyEmail,
} from '@/components/account/auth-forms';
import { stubFetch } from './fixtures';
import { router } from './setup';

const user = userEvent.setup();
const error = (code: string, message: string, details?: object[]) => ({
  error: { code, message, details },
});

describe('SignInForm', () => {
  const fill = async () => {
    await user.type(screen.getByLabelText('Email'), 'ada@example.test');
    await user.type(screen.getByLabelText('Password'), 'secret words');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
  };

  it('validates before calling the API and moves focus to the first problem', async () => {
    const fetch = stubFetch(204);
    render(<SignInForm next="/dashboard" />);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter a valid email address',
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('signs in and continues to the requested page', async () => {
    const fetch = stubFetch(204);
    render(<SignInForm next="/papers/x" />);
    await fill();
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(router.replace).toHaveBeenCalledWith('/papers/x');
  });

  it('offers a new link when the email is unconfirmed', async () => {
    stubFetch(403, error('EMAIL_NOT_VERIFIED', 'Confirm first.'));
    render(<SignInForm next="/" />);
    await fill();
    expect(await screen.findByRole('alert')).toHaveTextContent('Confirm first.');
    expect(screen.getByRole('link', { name: /new confirmation link/i })).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('RegisterForm', () => {
  it('shows field errors from the API next to the field', async () => {
    stubFetch(
      422,
      error('VALIDATION_FAILED', 'Check.', [{ path: 'displayName', message: 'Too odd' }]),
    );
    render(<RegisterForm />);
    await user.type(screen.getByLabelText('Name'), 'Ada');
    await user.type(screen.getByLabelText('Email'), 'ada@example.test');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Too odd')).toBeVisible();
  });
});

describe('emailed links', () => {
  it('waits for a click before using the token', async () => {
    const fetch = stubFetch(204);
    window.location.hash = `#token=${'a'.repeat(43)}`;
    render(<VerifyEmail />);
    expect(fetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm email address' }));
    expect(await screen.findByRole('heading', { name: 'Email confirmed' })).toBeVisible();
  });

  it('explains a missing reset token', () => {
    render(<ResetPasswordForm />);
    expect(screen.getByRole('alert')).toHaveTextContent('needs the link from your email');
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });
});
