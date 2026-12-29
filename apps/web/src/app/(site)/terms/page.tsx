import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice } from '@/components/ui/feedback';

export const metadata: Metadata = { title: 'Terms and conditions' };

export default function TermsPage() {
  return (
    <div className="page py-10">
      <div className="prose-page">
        <h1 className="text-title font-bold">Terms and conditions</h1>
        <Notice tone="warning">This draft needs legal review before launch.</Notice>
        <h2>Using papers</h2>
        <p>
          Papers are provided for personal study. Copyright stays with the examination board or
          author. Do not sell papers or republish them elsewhere without permission from the rights
          holder.
        </p>
        <h2>Your account</h2>
        <p>
          Keep your password private and use your own account. We may suspend accounts that share
          access, disrupt the service or download in bulk.
        </p>
        <h2>Accuracy</h2>
        <p>
          We check papers before publishing them, but mistakes happen. Confirm dates, syllabuses and
          rules with your school or examination board.
        </p>
        <h2>Removal requests</h2>
        <p>
          If a paper should not be here,{' '}
          <Link href="/contact" className="link">
            tell us
          </Link>{' '}
          and we will look into it.
        </p>
      </div>
    </div>
  );
}
