import { Search } from 'lucide-react';
import Form from 'next/form';
import { Button } from '@/components/ui/button';

export function SearchBox() {
  return (
    <Form action="/search" role="search" className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden
          className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
        />
        <input
          name="q"
          type="search"
          required
          maxLength={120}
          aria-label="Search papers"
          placeholder="Subject, examination or year"
          className="h-13 w-full rounded-control border border-control bg-surface pr-3 pl-12 text-lg placeholder:text-muted"
        />
      </div>
      <Button type="submit" className="h-13 px-6">
        Search
      </Button>
    </Form>
  );
}
