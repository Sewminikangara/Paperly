import type { Board } from '@paperly/shared';
import { getData } from '@/lib/api-server';
import { requireStaff } from '@/lib/staff';
import { type TaxonomyItem, type TaxonomyKind, TaxonomyManager } from './taxonomy-manager';

export async function TaxonomyPage({ kind }: { kind: TaxonomyKind }) {
  await requireStaff('taxonomy.manage');
  const all = { includeInactive: true };
  const [items, boards] = await Promise.all([
    getData<TaxonomyItem[]>(`/${kind}`, all),
    kind === 'curriculums' || kind === 'examinations' ? getData<Board[]>('/boards', all) : [],
  ]);
  return <TaxonomyManager kind={kind} items={items} boards={boards} />;
}
