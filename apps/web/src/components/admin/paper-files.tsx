'use client';

import {
  type AdminPaperDetail,
  type FileKind,
  FILE_KINDS,
  formatBytes,
  type SignedUrl,
} from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { type ChangeEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, Notice } from '@/components/ui/feedback';
import { ConfirmButton, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { messageOf, send } from '@/lib/api-client';
import { formatDate, sentence } from '@/lib/format';

export function PaperFilesPanel({
  paper,
  canEdit,
  canRelease,
}: {
  paper: AdminPaperDetail;
  canEdit: boolean;
  canRelease: boolean;
}) {
  return (
    <Card className="space-y-5" aria-label="Files">
      <h2 className="text-lg font-semibold">Files</h2>
      {FILE_KINDS.map((kind) => (
        <FileRow key={kind} {...{ paper, kind, canEdit, canRelease }} />
      ))}
    </Card>
  );
}

function FileRow({
  paper,
  kind,
  canEdit,
  canRelease,
}: {
  paper: AdminPaperDetail;
  kind: FileKind;
  canEdit: boolean;
  canRelease: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const file = paper.files.find((candidate) => candidate.kind === kind);
  const name = sentence(kind);
  const path = `/admin/papers/${paper.id}/files/${kind}`;

  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setBusy(false);
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    await attempt(async () => {
      const body = new FormData();
      body.append('file', chosen);
      await send('PUT', path, body);
      toast(`${name} uploaded`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{name}</h3>
        {kind === 'marking_scheme' && file && (
          <Badge tone={paper.markingSchemeReleased ? 'success' : 'warning'}>
            {paper.markingSchemeReleased ? 'Released' : 'Withheld'}
          </Badge>
        )}
      </div>
      {file ? (
        <div className="text-sm">
          <p className="font-medium break-words">{file.originalName}</p>
          <p className="text-muted">
            {formatBytes(file.size)}, added {formatDate(file.createdAt)}
            {file.scanStatus === 'not_scanned' && ', not scanned for malware'}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted">No file yet.</p>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        {file && (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() =>
              attempt(async () =>
                setPreview((await send<SignedUrl>('POST', `${path}/preview`)).url),
              )
            }
          >
            Preview
          </Button>
        )}
        {canEdit && (
          <>
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              aria-label={`${name} PDF`}
              onChange={upload}
            />
            <Button
              size="sm"
              variant="secondary"
              loading={busy}
              onClick={() => input.current?.click()}
            >
              {file ? 'Replace' : 'Upload'} PDF
            </Button>
            {file && (
              <ConfirmButton
                label="Remove"
                title={`Remove the ${name.toLowerCase()}?`}
                description="The file is erased permanently and the paper needs a new review."
                confirmLabel="Remove file"
                onConfirm={async () => {
                  await send('DELETE', path);
                  toast('File removed');
                  router.refresh();
                }}
              />
            )}
          </>
        )}
        {kind === 'marking_scheme' && file && canRelease && paper.reviewStatus === 'approved' && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              attempt(async () => {
                const released = !paper.markingSchemeReleased;
                await send('PATCH', `/admin/papers/${paper.id}/marking-scheme`, { released });
                toast(released ? 'Marking scheme released' : 'Marking scheme withheld');
                router.refresh();
              })
            }
          >
            {paper.markingSchemeReleased ? 'Withhold' : 'Release to students'}
          </Button>
        )}
      </div>
      <Modal
        open={Boolean(preview)}
        onOpenChange={() => setPreview('')}
        title={`Preview: ${name}`}
        wide
      >
        <iframe
          src={preview || undefined}
          title={`Preview: ${name}`}
          className="h-[70dvh] w-full rounded border border-line"
        />
      </Modal>
    </div>
  );
}
