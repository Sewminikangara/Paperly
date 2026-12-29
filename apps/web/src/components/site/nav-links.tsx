'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

export interface NavItem {
  href: string;
  label: string;
}

/** Marks the current page. */
export function NavLinks({
  items,
  label,
  exact,
  direction = 'row',
}: {
  items: NavItem[];
  label: string;
  /** Address of the section root, which should not match its sub-pages. */
  exact?: string;
  direction?: 'row' | 'sidebar';
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className={direction === 'sidebar' ? 'overflow-x-auto' : undefined}>
      <ul className={cn('flex gap-1', direction === 'sidebar' && 'lg:flex-col')}>
        {items.map(({ href, label: text }) => {
          const current = pathname === href || (href !== exact && pathname.startsWith(`${href}/`));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className="flex min-h-11 items-center rounded-control px-3 text-[0.9375rem] font-medium whitespace-nowrap text-muted hover:bg-sunken hover:text-ink aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-strong"
              >
                {text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
