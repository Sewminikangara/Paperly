'use client';

import {
  type AdminUser,
  type CurrentUser,
  PRIVILEGED_ROLES,
  ROLE_LABELS,
  type RoleKey,
  ROLES,
  roleUpdateSchema,
  suspendSchema,
} from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { Select, Textarea } from '@/components/ui/field';
import { ConfirmButton, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { send } from '@/lib/api-client';
import { useApiForm } from '@/lib/use-api-form';

export function UserActions({ account, viewer }: { account: AdminUser; viewer: CurrentUser }) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState<'role' | 'suspend' | null>(null);
  const privileged = viewer.permissions.includes('users.manage_privileged');
  const allowed = (role: RoleKey) => privileged || !PRIVILEGED_ROLES.includes(role);
  const done = (message: string) => {
    setDialog(null);
    toast(message);
    router.refresh();
  };
  const base = `/admin/users/${account.id}`;
  const role = useApiForm({
    schema: roleUpdateSchema,
    submit: async (values) => {
      await send('PUT', `${base}/role`, values);
      done('Role changed');
    },
  });
  const suspend = useApiForm({
    schema: suspendSchema,
    submit: async (values) => {
      await send('POST', `${base}/suspend`, values);
      done('Account suspended');
    },
  });

  if (account.id === viewer.id) return <span className="text-muted">You</span>;
  if (!viewer.permissions.includes('users.manage') || !allowed(account.role))
    return <span className="text-muted">No access</span>;

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={() => setDialog('role')}>
        Change role
      </Button>
      {account.status === 'active' ? (
        <Button size="sm" variant="secondary" onClick={() => setDialog('suspend')}>
          Suspend
        </Button>
      ) : (
        <ConfirmButton
          label="Reactivate"
          title={`Reactivate ${account.displayName}?`}
          description="They will be able to sign in again."
          confirmLabel="Reactivate account"
          onConfirm={async () => {
            await send('POST', `${base}/reactivate`);
            done('Account reactivated');
          }}
        />
      )}
      <ConfirmButton
        label="Sign out"
        title={`Sign ${account.displayName} out everywhere?`}
        description="All their sessions end. They can sign in again."
        confirmLabel="Sign out everywhere"
        onConfirm={async () => {
          await send('POST', `${base}/revoke-sessions`);
          done('Sessions ended');
        }}
      />
      <Modal
        open={dialog === 'role'}
        onOpenChange={() => setDialog(null)}
        title="Change role"
        description={account.email}
      >
        <form method="post" onSubmit={role.onSubmit} noValidate className="space-y-5">
          {role.formError && <Notice tone="danger">{role.formError.message}</Notice>}
          <Select label="Role" name="role" defaultValue={account.role} error={role.errors.role}>
            {ROLES.filter(allowed).map((key) => (
              <option key={key} value={key}>
                {ROLE_LABELS[key]}
              </option>
            ))}
          </Select>
          <Button type="submit" loading={role.pending}>
            Save role
          </Button>
        </form>
      </Modal>
      <Modal
        open={dialog === 'suspend'}
        onOpenChange={() => setDialog(null)}
        title={`Suspend ${account.displayName}?`}
        description="They are signed out at once and cannot sign in until you reactivate them."
      >
        <form method="post" onSubmit={suspend.onSubmit} noValidate className="space-y-5">
          {suspend.formError && <Notice tone="danger">{suspend.formError.message}</Notice>}
          <Textarea
            label="Reason"
            name="reason"
            hint="Kept in the audit log."
            error={suspend.errors.reason}
          />
          <Button type="submit" variant="danger" loading={suspend.pending}>
            Suspend account
          </Button>
        </form>
      </Modal>
    </div>
  );
}
