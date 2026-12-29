import 'server-only';
import type { Category, Curriculum, Examination, Grade, Subject } from '@paperly/shared';
import type { PaperOptions } from '@/components/admin/paper-form';
import { getData } from './api-server';

export async function loadPaperOptions(): Promise<PaperOptions> {
  const all = { includeInactive: true };
  const [subjects, grades, curriculums, examinations, categories] = await Promise.all([
    getData<Subject[]>('/subjects', all),
    getData<Grade[]>('/grades', all),
    getData<Curriculum[]>('/curriculums', all),
    getData<Examination[]>('/examinations', all),
    getData<Category[]>('/categories', all),
  ]);
  return { subjects, grades, curriculums, examinations, categories };
}
