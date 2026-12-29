import type { ActivityItem } from '@paperly/shared';
import { PaperCard } from '@/components/papers/paper-card';
import { formatDate } from '@/lib/format';
import { RemoveBookmark } from './remove-bookmark';

export function ActivityList({
  items,
  verb,
  removable,
}: {
  items: ActivityItem[];
  verb: 'Saved' | 'Viewed' | 'Downloaded';
  removable?: boolean;
}) {
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const action = item.kind === 'marking_scheme' ? 'Marking scheme downloaded' : verb;
        const note = `${action} on ${formatDate(item.occurredAt)}`;
        return (
          <li key={item.id}>
            {item.paper ? (
              <PaperCard
                paper={item.paper}
                footer={
                  <span className="flex flex-wrap items-center gap-x-4">
                    {note}
                    {removable && (
                      <RemoveBookmark paperId={item.paper.id} title={item.paper.title} />
                    )}
                  </span>
                }
              />
            ) : (
              <div className="rounded-card border border-line bg-surface p-4 text-sm">
                <p className="font-semibold">{item.paperTitle}</p>
                <p className="text-muted">{note}. This paper is no longer available.</p>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
