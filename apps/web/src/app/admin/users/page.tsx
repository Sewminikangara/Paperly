import {
  type AdminUser,
  adminUserQuerySchema,
  ROLE_LABELS,
  ROLES,
  USER_STATUSES,
} from '@paperly/shared';
import type { Metadata } from 'next';
import Form from 'next/form';
import { UserActions } from '@/components/admin/user-actions';
import { Button } from '@/components/ui/button';
import { PageHeader, Table } from '@/components/ui/card';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { getPage } from '@/lib/api-server';
import { formatDate, sentence } from '@/lib/format';
import { readParams, type SearchParams } from '@/lib/params';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Users' };

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireStaff('users.read');
  const query = await readParams(adminUserQuerySchema, searchParams);
  const { data, meta } = await getPage<AdminUser>('/admin/users', query);
  return (
    <>
      <PageHeader title="Users" />
      <Form
        action="/admin/users"
        key={JSON.stringify(query)}
        className="grid items-end gap-3 pb-5 sm:grid-cols-[1fr_auto_auto_auto]"
      >
        <Input label="Name or email" name="q" type="search" defaultValue={query.q} />
        <Select label="Role" name="role" defaultValue={query.role ?? ''}>
          <option value="">Any</option>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </Select>
        <Select label="Status" name="status" defaultValue={query.status ?? ''}>
          <option value="">Any</option>
          {USER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {sentence(status)}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </Form>
      {data.length ? (
        <Table label="Users" head={['User', 'Role', 'Status', 'Last sign-in', 'Actions']}>
          {data.map((account) => (
            <tr key={account.id}>
              <td>
                <span className="font-semibold">{account.displayName}</span>
                <p className="text-muted">{account.email}</p>
              </td>
              <td className="whitespace-nowrap">{ROLE_LABELS[account.role]}</td>
              <td>
                {account.status === 'suspended' ? (
                  <Badge tone="danger">Suspended</Badge>
                ) : account.emailVerified ? (
                  <Badge tone="success">Active</Badge>
                ) : (
                  <Badge tone="warning">Unconfirmed</Badge>
                )}
              </td>
              <td className="whitespace-nowrap">
                {account.lastLoginAt ? formatDate(account.lastLoginAt) : 'Never'}
              </td>
              <td>
                <UserActions account={account} viewer={viewer} />
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState title="No users match">Try a shorter name or fewer filters.</EmptyState>
      )}
      <Pagination
        meta={meta}
        path="/admin/users"
        params={{ ...query, page: undefined, pageSize: undefined }}
      />
    </>
  );
}
