'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { messageOf, send } from '@/lib/api-client';

export function RemoveBookmark({ paperId, title }: { paperId: string; title: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  async function remove() {
    setPending(true);
    try {
      await send('DELETE', `/bookmarks/${paperId}`);
      toast('Bookmark removed');
      router.refresh();
    } catch (error) {
      toast(messageOf(error), 'danger');
      setPending(false);
    }
  }
  return (
    <button
      type="button"
      onClick={remove}
      disabled={pending}
      aria-label={`Remove bookmark: ${title}`}
      className="link min-h-11"
    >
      Remove
    </button>
  );
}
