import type { Metadata } from 'next';
import { PaperForm } from '@/components/admin/paper-form';
import { PageHeader } from '@/components/ui/card';
import { Notice } from '@/components/ui/feedback';
import { loadPaperOptions } from '@/lib/paper-options';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Add paper' };

export default async function NewPaperPage() {
  await requireStaff('papers.manage');
  const options = await loadPaperOptions();
  const missing = Object.entries(options)
    .filter(([, items]) => items.length === 0)
    .map(([name]) => (name === 'categories' ? 'paper types' : name));
  return (
    <>
      <PageHeader title="Add paper">
        Describe the paper first. You can upload its PDF in the next step.
      </PageHeader>
      {missing.length > 0 ? (
        <Notice tone="warning">Before adding papers, set up: {missing.join(', ')}.</Notice>
      ) : (
        <PaperForm options={options} />
      )}
    </>
  );
}
