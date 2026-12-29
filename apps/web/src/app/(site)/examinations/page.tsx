import type { Board, Examination } from '@paperly/shared';
import type { Metadata } from 'next';
import { TaxonomyIndex } from '@/components/papers/taxonomy-index';
import { getData } from '@/lib/api-server';

export const metadata: Metadata = { title: 'Examinations' };

export default async function ExaminationsPage() {
  const [examinations, boards] = await Promise.all([
    getData<Examination[]>('/examinations'),
    getData<Board[]>('/boards'),
  ]);
  const boardName = new Map(boards.map((board) => [board.id, board.name]));
  return (
    <TaxonomyIndex
      title="Examinations"
      intro="Choose an examination to see papers from every year."
      filter="examination"
      items={examinations.map((exam) => ({ ...exam, note: boardName.get(exam.boardId) }))}
    />
  );
}
