import type { Subject } from '@paperly/shared';
import type { Metadata } from 'next';
import { TaxonomyIndex } from '@/components/papers/taxonomy-index';
import { getData } from '@/lib/api-server';

export const metadata: Metadata = { title: 'Subjects' };

export default async function SubjectsPage() {
  const items = await getData<Subject[]>('/subjects');
  return (
    <TaxonomyIndex
      title="Subjects"
      intro="Choose a subject to see its papers."
      filter="subject"
      items={items}
    />
  );
}
