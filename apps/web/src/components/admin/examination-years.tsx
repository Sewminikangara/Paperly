'use client';

import { examinationYearInputSchema } from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { Input } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { messageOf, send } from '@/lib/api-client';
import { useApiForm } from '@/lib/use-api-form';
import type { TaxonomyItem } from './taxonomy-manager';

export function ExaminationYears({ examination }: { examination: TaxonomyItem }) {
  const router = useRouter();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: examinationYearInputSchema,
    read: (form) => ({
      year: form.get('year') ? Number(form.get('year')) : undefined,
      session: form.get('session'),
    }),
    submit: async (values) => {
      await send('POST', `/examinations/${examination.id}/years`, values);
      formRef.current?.reset();
      toast(`${values.year} added`);
      router.refresh();
    },
  });

  async function remove(id: string) {
    setRemoveError('');
    try {
      await send('DELETE', `/examinations/${examination.id}/years/${id}`);
      router.refresh();
    } catch (error) {
      setRemoveError(messageOf(error));
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        aria-label={`Years of ${examination.name}`}
        onClick={() => setOpen(true)}
      >
        Years ({examination.years?.length ?? 0})
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={`Years: ${examination.name}`}>
        <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="space-y-4">
          {formError && <Notice tone="danger">{formError.message}</Notice>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Year" name="year" type="number" error={errors.year} />
            <Input
              label="Session"
              name="session"
              optional
              placeholder="May/June"
              error={errors.session}
            />
          </div>
          <Button type="submit" loading={pending}>
            Add year
          </Button>
        </form>
        {removeError && (
          <div className="pt-4">
            <Notice tone="danger">{removeError}</Notice>
          </div>
        )}
        <ul className="mt-5 divide-y divide-line border-t border-line">
          {examination.years?.map((year) => {
            const name = `${year.year}${year.session && `, ${year.session}`}`;
            return (
              <li key={year.id} className="flex min-h-11 items-center justify-between py-1">
                <span className="tabular-nums">{name}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove ${name}`}
                  onClick={() => remove(year.id)}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      </Modal>
    </>
  );
}
