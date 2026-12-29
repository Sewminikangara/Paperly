'use client';

import { type Settings, settingsSchema } from '@paperly/shared';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { Checkbox, Input, Textarea } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { send } from '@/lib/api-client';
import { useApiForm } from '@/lib/use-api-form';

export function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const toast = useToast();
  const { onSubmit, errors, formError, pending } = useApiForm({
    schema: settingsSchema,
    read: (form) => ({
      registrationEnabled: form.has('registrationEnabled'),
      maxUploadMb: Number(form.get('maxUploadMb')),
      announcement: form.get('announcement'),
    }),
    submit: async (values) => {
      await send('PATCH', '/admin/settings', values);
      toast('Settings saved');
      router.refresh();
    },
  });
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="max-w-lg space-y-5">
      {formError && <Notice tone="danger">{formError.message}</Notice>}
      <Checkbox
        label="Allow new accounts"
        name="registrationEnabled"
        defaultChecked={settings.registrationEnabled}
      />
      <Input
        label="Largest PDF, in MB"
        name="maxUploadMb"
        type="number"
        min={1}
        max={100}
        hint="The server’s own limit still applies if it is lower."
        defaultValue={settings.maxUploadMb}
        error={errors.maxUploadMb}
      />
      <Textarea
        label="Announcement"
        name="announcement"
        optional
        hint="Shown at the top of every page. Leave empty to hide it."
        maxLength={280}
        defaultValue={settings.announcement}
        error={errors.announcement}
      />
      <Button type="submit" loading={pending}>
        Save settings
      </Button>
    </form>
  );
}
