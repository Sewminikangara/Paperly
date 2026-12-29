import Link from 'next/link';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { getPublicSettings, getViewer } from '@/lib/session';
import { AccountMenu } from './account-menu';
import { MobileNav } from './mobile-nav';
import { NavLinks } from './nav-links';
import { ThemeToggle } from './theme-toggle';

const MAIN = [
  { href: '/papers', label: 'Browse papers' },
  { href: '/subjects', label: 'Subjects' },
  { href: '/grades', label: 'Grades' },
  { href: '/examinations', label: 'Examinations' },
];
const FOOTER = [
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
];

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded text-xl font-bold tracking-tight">
      <svg aria-hidden viewBox="0 0 32 32" className="size-7">
        <rect x="4" y="2" width="24" height="28" rx="3" className="fill-[#2340c7]" />
        <path d="M10 2v28" className="stroke-white/45" strokeWidth="1.5" />
        <path
          d="M14.5 17.5l3.2 3.3 6-8.3"
          fill="none"
          className="stroke-[#ffe45c]"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Paperly
    </Link>
  );
}

/** Header, announcement and footer shared by every page. */
export async function SiteFrame({ children }: { children: ReactNode }) {
  const [viewer, { announcement, registrationEnabled }] = await Promise.all([
    getViewer(),
    getPublicSettings(),
  ]);
  return (
    <>
      {announcement && (
        <p className="bg-warning-soft px-4 py-2 text-center text-sm font-medium text-warning">
          {announcement}
        </p>
      )}
      <header className="border-b border-line bg-surface">
        <div className="page flex h-16 items-center gap-2 sm:gap-6">
          <Logo />
          <div className="hidden md:block">
            <NavLinks items={MAIN} label="Main" />
          </div>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            {viewer ? (
              <AccountMenu user={viewer} />
            ) : (
              <>
                <ButtonLink href="/sign-in" variant="ghost" size="sm">
                  Sign in
                </ButtonLink>
                {registrationEnabled && (
                  <ButtonLink href="/register" size="sm" className="max-sm:hidden">
                    Create account
                  </ButtonLink>
                )}
              </>
            )}
            <MobileNav items={MAIN} />
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="mt-16 border-t border-line">
        <div className="page flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6 text-sm text-muted">
          <p>Paperly helps students prepare with real examination papers.</p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-5">
              {FOOTER.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="inline-flex min-h-11 items-center hover:text-ink hover:underline"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </footer>
    </>
  );
}
