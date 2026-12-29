'use client';

import {
  type AdminPaperDetail,
  type Category,
  type Curriculum,
  type Examination,
  type Grade,
  paperInputSchema,
  type Subject,
  VISIBILITIES,
} from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { Input, Select, Textarea } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { send } from '@/lib/api-client';
import { useApiForm } from '@/lib/use-api-form';

export interface PaperOptions {
  subjects: Subject[];
  grades: Grade[];
  curriculums: Curriculum[];
  examinations: Examination[];
  categories: Category[];
}

const VISIBILITY_LABELS = {
  public: 'Everyone can find it',
  registered: 'Signed-in readers only',
  staff: 'Content staff only',
};

const choices = (items: { id: string; name: string }[]) => [
  <option key="" value="" disabled>
    Choose
  </option>,
  ...items.map((item) => (
    <option key={item.id} value={item.id}>
      {item.name}
    </option>
  )),
];

export function PaperForm({ options, paper }: { options: PaperOptions; paper?: AdminPaperDetail }) {
  const router = useRouter();
  const toast = useToast();
  const [examinationId, setExaminationId] = useState(paper?.examination.id ?? '');
  const examination = options.examinations.find(({ id }) => id === examinationId);
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: paperInputSchema,
    submit: async (values) => {
      if (paper) {
        await send('PUT', `/admin/papers/${paper.id}`, { ...values, version: paper.version });
        toast('Paper saved');
        router.refresh();
      } else {
        const created = await send<AdminPaperDetail>('POST', '/admin/papers', values);
        toast('Draft created. Now upload the PDF.');
        router.push(`/admin/papers/${created.id}`);
      }
    },
  });
  const curriculums = options.curriculums.filter(({ boardId }) => boardId === examination?.boardId);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      {formError && <Notice tone="danger">{formError.message}</Notice>}
      <Input label="Title" name="title" defaultValue={paper?.title} error={errors.title} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label="Subject"
          name="subjectId"
          defaultValue={paper?.subject.id ?? ''}
          error={errors.subjectId}
        >
          {choices(options.subjects)}
        </Select>
        <Select
          label="Grade"
          name="gradeId"
          defaultValue={paper?.grade.id ?? ''}
          error={errors.gradeId}
        >
          {choices(options.grades)}
        </Select>
        <Select
          label="Examination"
          name="examinationId"
          value={examinationId}
          onChange={(event) => setExaminationId(event.target.value)}
        >
          {choices(options.examinations)}
        </Select>
        <Select
          key={`year-${examinationId}`}
          label="Examination year"
          name="examinationYearId"
          disabled={!examination}
          defaultValue={
            examination?.years.some(({ id }) => id === paper?.examinationYearId)
              ? paper?.examinationYearId
              : ''
          }
          error={errors.examinationYearId && 'Choose an examination and year'}
        >
          {choices(
            (examination?.years ?? []).map(({ id, year, session }) => ({
              id,
              name: session ? `${year}, ${session}` : String(year),
            })),
          )}
        </Select>
        <Select
          key={`curriculum-${examinationId}`}
          label="Curriculum"
          name="curriculumId"
          disabled={!examination}
          defaultValue={
            curriculums.some(({ id }) => id === paper?.curriculum.id) ? paper?.curriculum.id : ''
          }
          error={errors.curriculumId && 'Choose a curriculum from the same board'}
        >
          {choices(curriculums)}
        </Select>
        <Select
          label="Paper type"
          name="categoryId"
          defaultValue={paper?.category.id ?? ''}
          error={errors.categoryId}
        >
          {choices(options.categories)}
        </Select>
        <Input
          label="Paper code"
          name="paperCode"
          optional
          placeholder="Paper 2"
          defaultValue={paper?.paperCode}
          error={errors.paperCode}
        />
        <Input
          label="Language code"
          name="language"
          hint="For example en, si or pt-BR."
          defaultValue={paper?.language ?? 'en'}
          error={errors.language}
        />
      </div>
      <Select label="Visibility" name="visibility" defaultValue={paper?.visibility ?? 'public'}>
        {VISIBILITIES.map((value) => (
          <option key={value} value={value}>
            {VISIBILITY_LABELS[value]}
          </option>
        ))}
      </Select>
      <Textarea
        label="Description"
        name="description"
        optional
        defaultValue={paper?.description ?? ''}
        error={errors.description}
      />
      <Button type="submit" loading={pending}>
        {paper ? 'Save changes' : 'Create draft'}
      </Button>
    </form>
  );
}
