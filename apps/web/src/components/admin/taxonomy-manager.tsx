'use client';

import {
  type Board,
  boardInputSchema,
  categoryInputSchema,
  curriculumInputSchema,
  type ExaminationYear,
  examinationInputSchema,
  gradeInputSchema,
  slugify,
  subjectInputSchema,
} from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { PageHeader, Table } from '@/components/ui/card';
import { Badge, EmptyState, Notice } from '@/components/ui/feedback';
import { Checkbox, Input, Select, Textarea } from '@/components/ui/field';
import { ConfirmButton, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { send } from '@/lib/api-client';
import { useApiForm } from '@/lib/use-api-form';
import { ExaminationYears } from './examination-years';

const KINDS = {
  subjects: { title: 'Subjects', one: 'subject', schema: subjectInputSchema, extra: null },
  categories: { title: 'Paper types', one: 'paper type', schema: categoryInputSchema, extra: null },
  grades: { title: 'Grades', one: 'grade', schema: gradeInputSchema, extra: 'level' },
  boards: { title: 'Boards', one: 'board', schema: boardInputSchema, extra: 'countryCode' },
  curriculums: {
    title: 'Curriculums',
    one: 'curriculum',
    schema: curriculumInputSchema,
    extra: 'boardId',
  },
  examinations: {
    title: 'Examinations',
    one: 'examination',
    schema: examinationInputSchema,
    extra: 'boardId',
  },
} as const;
export type TaxonomyKind = keyof typeof KINDS;

export interface TaxonomyItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  paperCount: number;
  level?: number;
  countryCode?: string | null;
  boardId?: string;
  years?: ExaminationYear[];
}

/** List, create, edit and delete for one catalogue dimension. */
export function TaxonomyManager({
  kind,
  items,
  boards = [],
}: {
  kind: TaxonomyKind;
  items: TaxonomyItem[];
  boards?: Board[];
}) {
  const { title, one, extra } = KINDS[kind];
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<TaxonomyItem | 'new' | null>(null);
  const needsBoard = extra === 'boardId' && boards.length === 0;
  const boardName = new Map(boards.map((board) => [board.id, board.name]));
  const extraHead = { level: 'Order', countryCode: 'Country', boardId: 'Board' };
  const add = (
    <Button onClick={() => setEditing('new')} disabled={needsBoard}>
      Add {one}
    </Button>
  );

  return (
    <>
      <PageHeader title={title} action={add} />
      {needsBoard && <Notice tone="warning">Add a board first. Every {one} belongs to one.</Notice>}
      {items.length ? (
        <Table
          label={title}
          head={[
            'Name',
            ...(extra ? [extraHead[extra]] : []),
            'Published papers',
            'State',
            'Actions',
          ]}
        >
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <span className="font-semibold">{item.name}</span>
                <p className="text-muted">{item.slug}</p>
              </td>
              {extra && (
                <td>
                  {extra === 'boardId' ? boardName.get(item.boardId ?? '') : (item[extra] ?? 'Any')}
                </td>
              )}
              <td className="tabular-nums">{item.paperCount}</td>
              <td>
                {item.isActive ? (
                  <Badge tone="success">Active</Badge>
                ) : (
                  <Badge tone="warning">Hidden</Badge>
                )}
              </td>
              <td>
                <div className="flex gap-2">
                  {kind === 'examinations' && <ExaminationYears examination={item} />}
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => setEditing(item)}
                  >
                    Edit
                  </Button>
                  <ConfirmButton
                    label="Delete"
                    title={`Delete ${item.name}?`}
                    description="This is only possible while nothing uses it. To hide it instead, edit it and clear Active."
                    confirmLabel={`Delete ${one}`}
                    onConfirm={async () => {
                      await send('DELETE', `/${kind}/${item.id}`);
                      toast(`${item.name} deleted`);
                      router.refresh();
                    }}
                  />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        !needsBoard && (
          <EmptyState title={`No ${title.toLowerCase()} yet`}>
            Add the first one to start.
          </EmptyState>
        )
      )}
      <Modal
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === 'new' ? `Add ${one}` : `Edit ${one}`}
      >
        {editing && (
          <TaxonomyForm
            kind={kind}
            item={editing === 'new' ? null : editing}
            boards={boards}
            onSaved={(message) => {
              setEditing(null);
              toast(message);
              router.refresh();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function TaxonomyForm({
  kind,
  item,
  boards,
  onSaved,
}: {
  kind: TaxonomyKind;
  item: TaxonomyItem | null;
  boards: Board[];
  onSaved: (message: string) => void;
}) {
  const { schema, extra, one } = KINDS[kind];
  const [slug, setSlug] = useState(item?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(item));
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema,
    read: (form) => ({
      ...Object.fromEntries(form),
      isActive: form.has('isActive'),
      ...(extra === 'level' && {
        level: form.get('level') ? Number(form.get('level')) : undefined,
      }),
    }),
    submit: async (values) => {
      await send(item ? 'PUT' : 'POST', item ? `/${kind}/${item.id}` : `/${kind}`, values);
      onSaved(`${values.name} saved`);
    },
  });
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      {formError && <Notice tone="danger">{formError.message}</Notice>}
      <Input
        label="Name"
        name="name"
        defaultValue={item?.name}
        error={errors.name}
        onChange={(event) => !slugEdited && setSlug(slugify(event.target.value))}
      />
      <Input
        label="Slug"
        name="slug"
        hint="Used in page addresses."
        value={slug}
        error={errors.slug}
        onChange={(event) => {
          setSlugEdited(true);
          setSlug(event.target.value);
        }}
      />
      {extra === 'level' && (
        <Input
          label="Order"
          name="level"
          type="number"
          min={0}
          max={100}
          hint="Lower numbers are listed first."
          defaultValue={item?.level}
          error={errors.level}
        />
      )}
      {extra === 'countryCode' && (
        <Input
          label="Country code"
          name="countryCode"
          optional
          hint="Two letters, such as LK or GB. Leave empty for international boards."
          maxLength={2}
          defaultValue={item?.countryCode ?? ''}
          error={errors.countryCode}
        />
      )}
      {extra === 'boardId' && (
        <Select
          label="Board"
          name="boardId"
          defaultValue={item?.boardId ?? ''}
          error={errors.boardId}
        >
          <option value="" disabled>
            Choose a board
          </option>
          {boards.map((board) => (
            <option key={board.id} value={board.id}>
              {board.name}
            </option>
          ))}
        </Select>
      )}
      <Textarea
        label="Description"
        name="description"
        optional
        defaultValue={item?.description ?? ''}
        error={errors.description}
      />
      <Checkbox
        label="Active: shown to students"
        name="isActive"
        defaultChecked={item?.isActive ?? true}
      />
      <Button type="submit" loading={pending}>
        Save {one}
      </Button>
    </form>
  );
}
