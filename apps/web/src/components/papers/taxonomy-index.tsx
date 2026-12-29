import Link from 'next/link';
import { PageHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { count } from '@/lib/format';

interface Item {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  paperCount: number;
  note?: string;
}

export function TaxonomyIndex({
  title,
  intro,
  filter,
  items,
}: {
  title: string;
  intro: string;
  filter: 'subject' | 'grade' | 'examination';
  items: Item[];
}) {
  return (
    <div className="page py-10">
      <PageHeader title={title}>{intro}</PageHeader>
      {items.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="relative rounded-card border border-line bg-surface p-5 transition-colors focus-within:border-accent hover:border-accent"
            >
              <h2 className="text-lg font-semibold">
                <Link
                  href={`/papers?${filter}=${item.slug}`}
                  className="outline-none after:absolute after:inset-0"
                >
                  {item.name}
                </Link>
              </h2>
              {item.description && (
                <p className="mt-1 line-clamp-2 text-sm text-muted">{item.description}</p>
              )}
              <p className="mt-3 text-sm text-muted">
                {count(item.paperCount, 'paper')}
                {item.note && `, ${item.note}`}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={`No ${title.toLowerCase()} yet`}>
          They appear here once the content team adds them.
        </EmptyState>
      )}
    </div>
  );
}
