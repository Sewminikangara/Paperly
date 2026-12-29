import type { Metadata } from 'next';
import { TaxonomyPage } from '@/components/admin/taxonomy-page';

export const metadata: Metadata = { title: 'Subjects' };

export default function Page() {
  return <TaxonomyPage kind="subjects" />;
}
