'use client';

import { Menu as MenuIcon } from 'lucide-react';
import Link from 'next/link';
import { Menu, MenuItem } from '@/components/ui/menu';
import type { NavItem } from './nav-links';

export function MobileNav({ items }: { items: NavItem[] }) {
  return (
    <div className="md:hidden">
      <Menu label="Main menu" trigger={<MenuIcon aria-hidden className="size-5" />}>
        {items.map(({ href, label }) => (
          <MenuItem key={href} asChild>
            <Link href={href}>{label}</Link>
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}
