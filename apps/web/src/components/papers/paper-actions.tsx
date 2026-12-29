'use client';

import type { FileKind, SignedUrl } from '@paperly/shared';
import { Bookmark, Download, Eye } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { messageOf, send } from '@/lib/api-client';
import { cn } from '@/lib/cn';

export function BookmarkButton({ paperId, initial }: { paperId: string; initial: boolean }) {
  const toast = useToast();
  const [saved, setSaved] = useState(initial);
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    try {
      await send(saved ? 'DELETE' : 'PUT', `/bookmarks/${paperId}`);
      setSaved(!saved);
      toast(saved ? 'Bookmark removed' : 'Paper bookmarked');
    } catch (error) {
      toast(messageOf(error), 'danger');
    } finally {
      setPending(false);
    }
  }
  return (
    <Button variant="secondary" loading={pending} onClick={toggle}>
      {!pending && <Bookmark aria-hidden className={cn('size-4', saved && 'fill-current')} />}
      {saved ? 'Remove bookmark' : 'Bookmark'}
    </Button>
  );
}

const NAMES: Record<FileKind, string> = {
  question_paper: 'question paper',
  marking_scheme: 'marking scheme',
};

/** Viewing and downloading. Each action asks the API for a new short-lived link. */
export function PaperFiles({ paperId, kinds }: { paperId: string; kinds: FileKind[] }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [viewer, setViewer] = useState<{ kind: FileKind; url: string } | null>(null);

  async function open(kind: FileKind, disposition: 'inline' | 'attachment') {
    setBusy(kind + disposition);
    try {
      const { url } = await send<SignedUrl>('POST', `/papers/${paperId}/file-access`, {
        kind,
        disposition,
      });
      if (disposition === 'inline') setViewer({ kind, url });
      else window.location.assign(url);
    } catch (error) {
      toast(messageOf(error), 'danger');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line border-y border-line">
        {kinds.map((kind) => (
          <li key={kind} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="inline-block font-semibold first-letter:uppercase">{NAMES[kind]}</span>
            <span className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                loading={busy === `${kind}inline`}
                aria-label={`View ${NAMES[kind]}`}
                onClick={() => open(kind, 'inline')}
              >
                <Eye aria-hidden className="size-4" /> View
              </Button>
              <Button
                size="sm"
                loading={busy === `${kind}attachment`}
                aria-label={`Download ${NAMES[kind]}`}
                onClick={() => open(kind, 'attachment')}
              >
                <Download aria-hidden className="size-4" /> Download
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {viewer && (
        <div className="space-y-2">
          <p className="text-sm text-muted">
            If the paper does not appear,{' '}
            <a href={viewer.url} target="_blank" rel="noreferrer" className="link">
              open it in a new tab
            </a>
            .
          </p>
          <iframe
            key={viewer.url}
            src={viewer.url}
            title={`Viewer: ${NAMES[viewer.kind]}`}
            className="h-[80dvh] w-full rounded-card border border-line bg-surface"
          />
        </div>
      )}
    </div>
  );
}

/** Adds the paper to "Recently viewed". Failure is harmless, so it stays silent. */
export function RecordView({ paperId }: { paperId: string }) {
  useEffect(() => {
    send('POST', `/papers/${paperId}/views`).catch(() => undefined);
  }, [paperId]);
  return null;
}
