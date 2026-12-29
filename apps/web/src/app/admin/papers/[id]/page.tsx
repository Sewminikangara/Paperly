import type { AdminPaperDetail } from '@paperly/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PaperFilesPanel } from '@/components/admin/paper-files';
import { PaperForm } from '@/components/admin/paper-form';
import { PaperWorkflow } from '@/components/admin/paper-workflow';
import { PageHeader } from '@/components/ui/card';
import { Notice } from '@/components/ui/feedback';
import { getDataOr404 } from '@/lib/api-server';
import { loadPaperOptions } from '@/lib/paper-options';
import { allows } from '@/lib/session';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Edit paper' };

export default async function EditPaperPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff('papers.manage', 'papers.review');
  const { id } = await params;
  const [paper, options] = await Promise.all([
    getDataOr404<AdminPaperDetail>(`/admin/papers/${encodeURIComponent(id)}`),
    loadPaperOptions(),
  ]);
  const canEdit = paper.status === 'draft' && Boolean(allows(user, 'papers.manage'));
  return (
    <>
      <PageHeader
        title={paper.title}
        action={
          paper.status === 'published' && (
            <Link href={`/papers/${paper.slug}`} className="link">
              View on site
            </Link>
          )
        }
      />
      <div className="grid items-start gap-8 xl:grid-cols-[1fr_21rem]">
        <div className="min-w-0 space-y-5">
          {canEdit && paper.reviewStatus !== 'not_submitted' && (
            <Notice>
              Saving changes or replacing a file sends the paper back to “not submitted”.
            </Notice>
          )}
          {!canEdit && (
            <Notice>
              These details are read-only.{' '}
              {paper.status !== 'draft' && 'Return the paper to draft to edit it.'}
            </Notice>
          )}
          <fieldset disabled={!canEdit} className="min-w-0">
            <legend className="sr-only">Paper details</legend>
            {/* The version changes with every save, which resets the form to the stored values. */}
            <PaperForm key={paper.version} options={options} paper={paper} />
          </fieldset>
        </div>
        <div className="space-y-5 max-xl:order-first">
          <PaperWorkflow paper={paper} user={user} />
          <PaperFilesPanel
            paper={paper}
            canEdit={canEdit}
            canRelease={Boolean(allows(user, 'papers.publish'))}
          />
        </div>
      </div>
    </>
  );
}
