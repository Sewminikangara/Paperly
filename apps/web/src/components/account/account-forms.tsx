'use client';

import {
  changePasswordSchema,
  type Grade,
  PASSWORD_MIN_LENGTH,
  type Profile,
  profileUpdateSchema,
  type SessionInfo,
} from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, Notice } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/field';
import { ConfirmButton } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { send } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import { useApiForm } from '@/lib/use-api-form';

export function ProfileForm({ profile, grades }: { profile: Profile; grades: Grade[] }) {
  const router = useRouter();
  const toast = useToast();
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: profileUpdateSchema,
    read: (form) => ({
      displayName: form.get('displayName'),
      gradeId: form.get('gradeId') || null,
    }),
    submit: async (values) => {
      await send('PUT', '/users/me', values);
      toast('Profile saved');
      router.refresh();
    },
  });
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="max-w-md space-y-5">
      {formError && <Notice tone="danger">{formError.message}</Notice>}
      <Input label="Email" name="email" value={profile.email} disabled readOnly />
      <Input
        label="Name"
        name="displayName"
        autoComplete="name"
        defaultValue={profile.displayName}
        error={errors.displayName}
      />
      <Select
        label="Grade"
        name="gradeId"
        optional
        defaultValue={profile.gradeId ?? ''}
        error={errors.gradeId}
      >
        <option value="">Not set</option>
        {grades.map((grade) => (
          <option key={grade.id} value={grade.id}>
            {grade.name}
          </option>
        ))}
      </Select>
      <Button type="submit" loading={pending}>
        Save profile
      </Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const router = useRouter();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: changePasswordSchema,
    submit: async (values) => {
      await send('POST', '/auth/change-password', values);
      formRef.current?.reset();
      toast('Password changed. Other devices were signed out.');
      router.refresh();
    },
  });
  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="max-w-md space-y-5">
      {formError && <Notice tone="danger">{formError.message}</Notice>}
      <Input
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword}
      />
      <Input
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        error={errors.newPassword}
      />
      <Button type="submit" loading={pending}>
        Change password
      </Button>
    </form>
  );
}

export function SessionList({ sessions }: { sessions: SessionInfo[] }) {
  const router = useRouter();
  const toast = useToast();
  const revoke = async (path: string, message: string) => {
    await send('DELETE', path);
    toast(message);
    router.refresh();
  };
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line border-y border-line">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
          >
            <div className="min-w-0">
              <p className="font-medium break-words">{session.userAgent ?? 'Unknown browser'}</p>
              <p className="text-muted">
                Last used {formatDateTime(session.lastUsedAt)}
                {session.ip && `, from ${session.ip}`}
              </p>
            </div>
            {session.current ? (
              <Badge tone="success">This device</Badge>
            ) : (
              <ConfirmButton
                label="Sign out"
                title="Sign out this device?"
                description="It will need the password to sign in again."
                confirmLabel="Sign out device"
                onConfirm={() => revoke(`/auth/sessions/${session.id}`, 'Device signed out')}
              />
            )}
          </li>
        ))}
      </ul>
      {sessions.length > 1 && (
        <ConfirmButton
          label="Sign out all other devices"
          title="Sign out all other devices?"
          description="Only this device will stay signed in."
          confirmLabel="Sign out devices"
          onConfirm={() => revoke('/auth/sessions', 'Other devices signed out')}
        />
      )}
    </div>
  );
}
