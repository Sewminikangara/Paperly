'use client';

import type { AdminPaperDetail, CurrentUser } from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/feedback';
import { Textarea } from '@/components/ui/field';
import { ConfirmButton } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { messageOf, send } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { StatusBadges } from './status-badges';

/** Offers exactly the steps that the paper's state and the user's permissions allow. */
export function PaperWorkflow({ paper, user }: { paper: AdminPaperDetail; user: CurrentUser }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notes, setNotes] = useState('');
  const can = (key: CurrentUser['permissions'][number]) => user.permissions.includes(key);
  const base = `/admin/papers/${paper.id}`;
  const isDraft = paper.status === 'draft';
  const hasPaper = paper.files.some((file) => file.kind === 'question_paper');
  const isOwn = paper.uploadedBy.id === user.id && user.role !== 'super_administrator';

  async function run(step: string, message: string, body?: unknown) {
    setBusy(step);
    setError('');
    try {
      await send('POST', `${base}/${step}`, body);
      toast(message);
      setNotes('');
      router.refresh();
    } catch (cause) {
      const field = cause instanceof ApiError ? Object.values(cause.fields)[0] : undefined;
      setError(field ?? messageOf(cause));
    } finally {
      setBusy('');
    }
  }

  return (
    <Card className="space-y-4" aria-label="Workflow">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Workflow</h2>
        <StatusBadges paper={paper} />
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      {paper.reviewNotes && (
        <Notice tone={paper.reviewStatus === 'changes_requested' ? 'warning' : 'info'}>
          <p className="font-semibold">
            Review notes{paper.reviewedBy && ` from ${paper.reviewedBy}`}
          </p>
          <p className="whitespace-pre-line">{paper.reviewNotes}</p>
        </Notice>
      )}

      {isDraft &&
        ['not_submitted', 'changes_requested'].includes(paper.reviewStatus) &&
        can('papers.manage') && (
          <>
            {!hasPaper && (
              <p className="text-sm text-muted">Upload the question paper before submitting.</p>
            )}
            <Button
              disabled={!hasPaper}
              loading={busy === 'submit'}
              onClick={() => run('submit', 'Submitted for review')}
            >
              Submit for review
            </Button>
          </>
        )}
      {paper.reviewStatus === 'pending' &&
        (!can('papers.review') || isOwn ? (
          <p className="text-sm text-muted">
            Waiting for another member of staff to review this paper.
          </p>
        ) : (
          <div className="space-y-3">
            <Textarea
              label="Review notes"
              name="notes"
              hint="Required when you ask for changes."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={Boolean(busy)}
                onClick={() => run('review', 'Paper approved', { decision: 'approve', notes })}
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                disabled={Boolean(busy)}
                onClick={() =>
                  run('review', 'Changes requested', { decision: 'request_changes', notes })
                }
              >
                Request changes
              </Button>
            </div>
          </div>
        ))}
      {can('papers.publish') &&
        paper.reviewStatus === 'approved' &&
        paper.status !== 'published' && (
          <Button loading={busy === 'publish'} onClick={() => run('publish', 'Paper published')}>
            Publish
          </Button>
        )}
      {can('papers.publish') && !isDraft && (
        <div className="flex flex-wrap gap-2">
          {paper.status === 'published' && (
            <Button
              variant="secondary"
              loading={busy === 'archive'}
              onClick={() => run('archive', 'Paper archived')}
            >
              Archive
            </Button>
          )}
          <Button
            variant="secondary"
            loading={busy === 'return-to-draft'}
            onClick={() => run('return-to-draft', 'Returned to draft')}
          >
            Return to draft
          </Button>
        </div>
      )}
      {can('papers.delete') && paper.status !== 'published' && (
        <ConfirmButton
          label="Delete paper"
          title="Delete this paper?"
          description="Its files are erased permanently. The audit log keeps a record of the deletion."
          confirmLabel="Delete paper"
          onConfirm={async () => {
            await send('DELETE', base);
            toast('Paper deleted');
            router.push('/admin/papers');
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}
