'use client';

import type { CurrentUser } from '@paperly/shared';
import { ChevronDown, LayoutDashboard, LogOut, Settings, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, MenuItem } from '@/components/ui/menu';
import { useToast } from '@/components/ui/toast';
import { messageOf, send } from '@/lib/api-client';

export function AccountMenu({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const toast = useToast();

  async function signOut() {
    try {
      await send('POST', '/auth/logout');
      router.push('/');
      router.refresh();
    } catch (error) {
      toast(messageOf(error), 'danger');
    }
  }

  return (
    <Menu
      label={`${user.displayName}, account menu`}
      trigger={
        <>
          <span className="max-w-32 truncate">{user.displayName}</span>
          <ChevronDown aria-hidden className="size-4" />
        </>
      }
    >
      <MenuItem asChild>
        <Link href="/dashboard">
          <LayoutDashboard aria-hidden className="size-4" /> Dashboard
        </Link>
      </MenuItem>
      <MenuItem asChild>
        <Link href="/dashboard/settings">
          <Settings aria-hidden className="size-4" /> Account settings
        </Link>
      </MenuItem>
      {user.permissions.length > 0 && (
        <MenuItem asChild>
          <Link href="/admin">
            <ShieldCheck aria-hidden className="size-4" /> Administration
          </Link>
        </MenuItem>
      )}
      <MenuItem onSelect={signOut}>
        <LogOut aria-hidden className="size-4" /> Sign out
      </MenuItem>
    </Menu>
  );
}
