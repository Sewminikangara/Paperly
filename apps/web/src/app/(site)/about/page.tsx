import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <div className="page py-10">
      <div className="prose-page">
        <h1 className="text-title font-bold">About Paperly</h1>
        <p>
          Working through real papers is one of the most reliable ways to prepare for an
          examination. Finding the right one is often harder than it should be. Paperly keeps past
          and model papers in one place and labels each with its subject, grade, board, curriculum
          and year.
        </p>
        <h2>How papers are added</h2>
        <p>
          Our content team uploads each paper as a draft. The file and its details are reviewed
          before it is published. Marking schemes are released separately, so some papers appear
          before their answers.
        </p>
        <h2>What you can do</h2>
        <ul>
          <li>Browse and search without an account.</li>
          <li>View, download and bookmark papers with a free account.</li>
          <li>Return to papers you viewed or downloaded from your dashboard.</li>
        </ul>
        <ButtonLink href="/papers">Browse papers</ButtonLink>
      </div>
    </div>
  );
}
