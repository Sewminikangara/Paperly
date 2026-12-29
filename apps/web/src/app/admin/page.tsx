import { type AdminOverview, formatBytes } from '@paperly/shared';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/card';
import { getData } from '@/lib/api-server';
import { requireStaff } from '@/lib/staff';

export default async function AdminPage() {
  await requireStaff('papers.manage', 'papers.review');
  const overview = await getData<AdminOverview>('/admin/overview');
  const figures: [string, string | number, string?][] = [
    ['Waiting for review', overview.papers.pendingReview, '/admin/papers?reviewStatus=pending'],
    ['Drafts', overview.papers.draft, '/admin/papers?status=draft'],
    ['Published', overview.papers.published, '/admin/papers?status=published'],
    ['Archived', overview.papers.archived, '/admin/papers?status=archived'],
    ['Registered users', overview.users],
    ['Downloads in 30 days', overview.downloadsLast30Days],
    ['Storage used', formatBytes(overview.storageBytes)],
  ];
  return (
    <>
      <PageHeader title="Overview" />
      <dl className="divide-y divide-line border-y border-line">
        {figures.map(([label, value, href]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt>
              {href ? (
                <Link href={href} className="link">
                  {label}
                </Link>
              ) : (
                label
              )}
            </dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
