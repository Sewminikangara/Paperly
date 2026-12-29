import { ButtonLink } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main id="main" className="page flex flex-1 flex-col items-start justify-center gap-4 py-20">
      <h1 className="text-title font-bold">We could not find that page</h1>
      <p className="max-w-lg text-muted">
        The address may be wrong, or the paper may have been withdrawn. If it is for signed-in
        readers only, sign in and try again.
      </p>
      <div className="flex gap-3">
        <ButtonLink href="/papers">Browse papers</ButtonLink>
        <ButtonLink href="/sign-in" variant="secondary">
          Sign in
        </ButtonLink>
      </div>
    </main>
  );
}
