import type { ReactNode } from 'react';
import { type NavItem, NavLinks } from './nav-links';
import { SiteFrame } from './site-frame';

/** Page frame with section navigation: a sidebar on large screens, a scrolling row on small ones. */
export function SectionFrame({
  label,
  items,
  children,
}: {
  label: string;
  items: NavItem[];
  children: ReactNode;
}) {
  return (
    <SiteFrame>
      <div className="page grid gap-6 py-6 lg:grid-cols-[13rem_1fr] lg:gap-10 lg:py-10">
        <div className="min-w-0">
          <NavLinks label={label} items={items} exact={items[0]?.href} direction="sidebar" />
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </SiteFrame>
  );
}
