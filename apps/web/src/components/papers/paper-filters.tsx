import type {
  Board,
  Category,
  Curriculum,
  Examination,
  Grade,
  PaperQuery,
  Subject,
} from '@paperly/shared';
import { SlidersHorizontal } from 'lucide-react';
import Form from 'next/form';
import { Button, ButtonLink } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { getData } from '@/lib/api-server';

export async function loadFilterOptions() {
  const [subjects, grades, boards, curriculums, examinations, categories] = await Promise.all([
    getData<Subject[]>('/subjects'),
    getData<Grade[]>('/grades'),
    getData<Board[]>('/boards'),
    getData<Curriculum[]>('/curriculums'),
    getData<Examination[]>('/examinations'),
    getData<Category[]>('/categories'),
  ]);
  return { subjects, grades, boards, curriculums, examinations, categories };
}
type Options = Awaited<ReturnType<typeof loadFilterOptions>>;

const LABELS = [
  ['subject', 'Subject', 'subjects'],
  ['grade', 'Grade', 'grades'],
  ['examination', 'Examination', 'examinations'],
  ['category', 'Paper type', 'categories'],
  ['board', 'Board', 'boards'],
  ['curriculum', 'Curriculum', 'curriculums'],
] as const;

export const activeFilters = (query: PaperQuery) =>
  [...LABELS.map(([name]) => name), 'year' as const, 'language' as const].filter(
    (name) => query[name],
  ).length;

/** A plain GET form: it works without JavaScript and every result page has a shareable address. */
export function PaperFilters({
  query,
  options,
  path,
}: {
  query: PaperQuery;
  options: Options;
  path: string;
}) {
  const years = [
    ...new Set(options.examinations.flatMap((exam) => exam.years.map(({ year }) => year))),
  ].sort((a, b) => b - a);
  const active = activeFilters(query);
  const key = JSON.stringify(query); // Remount so fields follow back and forward navigation.
  return (
    <Form action={path} key={key} role="search" className="space-y-4" aria-label="Filter papers">
      <Input label="Keywords" name="q" type="search" defaultValue={query.q} maxLength={120} />
      <details open={active > 0} className="lg:hidden">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
          <SlidersHorizontal aria-hidden className="size-4" /> Filters{active > 0 && ` (${active})`}
        </summary>
        <p className="text-sm text-muted">Choose any combination, then show results.</p>
      </details>
      <div className="space-y-4 max-lg:[details:not([open])+&]:hidden">
        {LABELS.map(([name, label, source]) => (
          <Select key={name} label={label} name={name} defaultValue={query[name] ?? ''}>
            <option value="">Any</option>
            {options[source].map((option) => (
              <option key={option.id} value={option.slug}>
                {option.name}
              </option>
            ))}
          </Select>
        ))}
        <Select label="Year" name="year" defaultValue={query.year ?? ''}>
          <option value="">Any</option>
          {years.map((year) => (
            <option key={year}>{year}</option>
          ))}
        </Select>
        <Input
          label="Language code"
          name="language"
          defaultValue={query.language}
          placeholder="en"
          maxLength={12}
          pattern="[a-z]{2,3}(-[A-Za-z0-9]{2,8})?"
          title='A language tag such as "en" or "pt-BR"'
        />
      </div>
      <Select label="Sort by" name="sort" defaultValue={query.sort ?? ''}>
        <option value="">Best match</option>
        <option value="newest">Recently added</option>
        <option value="year_desc">Year, newest first</option>
        <option value="year_asc">Year, oldest first</option>
        <option value="title">Title</option>
      </Select>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          Show results
        </Button>
        {(active > 0 || query.q) && (
          <ButtonLink href={path} variant="secondary">
            Clear
          </ButtonLink>
        )}
      </div>
    </Form>
  );
}
