import type { PermissionKey } from '@paperly/shared';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SectionFrame } from '@/components/site/section-frame';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = {
  title: { default: 'Administration', template: '%s | Paperly admin' },
  robots: { index: false },
};

const ITEMS: { href: string; label: string; needs: PermissionKey[] }[] = [
  { href: '/admin', label: 'Overview', needs: ['papers.manage', 'papers.review'] },
  { href: '/admin/papers', label: 'Papers', needs: ['papers.manage', 'papers.review'] },
  { href: '/admin/review', label: 'Content review', needs: ['papers.review'] },
  { href: '/admin/files', label: 'Files', needs: ['files.read'] },
  { href: '/admin/subjects', label: 'Subjects', needs: ['taxonomy.manage'] },
  { href: '/admin/grades', label: 'Grades', needs: ['taxonomy.manage'] },
  { href: '/admin/boards', label: 'Boards', needs: ['taxonomy.manage'] },
  { href: '/admin/curriculums', label: 'Curriculums', needs: ['taxonomy.manage'] },
  { href: '/admin/examinations', label: 'Examinations', needs: ['taxonomy.manage'] },
  { href: '/admin/categories', label: 'Paper types', needs: ['taxonomy.manage'] },
  { href: '/admin/users', label: 'Users', needs: ['users.read'] },
  { href: '/admin/audit-logs', label: 'Audit logs', needs: ['audit.read'] },
  { href: '/admin/settings', label: 'System settings', needs: ['settings.manage'] },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireStaff();
  const items = ITEMS.filter(({ needs }) => needs.some((key) => user.permissions.includes(key)));
  return (
    <SectionFrame label="Administration" items={items}>
      {children}
    </SectionFrame>
  );
}
