import type { Grade } from '@paperly/shared';
import type { Metadata } from 'next';
import { TaxonomyIndex } from '@/components/papers/taxonomy-index';
import { getData } from '@/lib/api-server';

export const metadata: Metadata = { title: 'Grades' };

export default async function GradesPage() {
  const items = await getData<Grade[]>('/grades');
  return (
    <TaxonomyIndex
      title="Grades"
      intro="Choose your grade to see papers at your level."
      filter="grade"
      items={items}
    />
  );
}
