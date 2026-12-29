'use client';

import { Button } from '@/components/ui/button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="page flex flex-1 flex-col items-start justify-center gap-4 py-20">
      <h1 className="text-title font-bold">This page did not load</h1>
      <p className="max-w-lg text-muted">
        Paperly could not get the information it needs. This is usually temporary.
        {error.digest && ` Reference: ${error.digest}.`}
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
