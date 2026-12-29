import type { Metadata } from 'next';
import { Notice } from '@/components/ui/feedback';

export const metadata: Metadata = { title: 'Contact' };

export default function ContactPage() {
  const email = process.env.SUPPORT_EMAIL;
  return (
    <div className="page py-10">
      <div className="prose-page">
        <h1 className="text-title font-bold">Contact</h1>
        {email ? (
          <p>
            Write to{' '}
            <a href={`mailto:${email}`} className="link">
              {email}
            </a>
            .
          </p>
        ) : (
          <Notice tone="warning">A contact address has not been set up for this site yet.</Notice>
        )}
        <h2>To help us answer quickly</h2>
        <ul>
          <li>For a problem with a paper, include its title and page address.</li>
          <li>
            For an account problem, write from the address you registered with. Never send your
            password.
          </li>
          <li>
            If you hold the rights to a paper and want it removed, tell us which one and how you own
            it.
          </li>
        </ul>
      </div>
    </div>
  );
}
