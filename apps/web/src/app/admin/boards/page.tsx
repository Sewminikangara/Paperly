import type { Metadata } from 'next';
import { TaxonomyPage } from '@/components/admin/taxonomy-page';

export const metadata: Metadata = { title: 'Boards' };

export default function Page() {
  return <TaxonomyPage kind="boards" />;
}
