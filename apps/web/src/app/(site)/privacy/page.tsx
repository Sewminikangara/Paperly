import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice } from '@/components/ui/feedback';

export const metadata: Metadata = { title: 'Privacy policy' };

export default function PrivacyPage() {
  return (
    <div className="page py-10">
      <div className="prose-page">
        <h1 className="text-title font-bold">Privacy policy</h1>
        <Notice tone="warning">
          This draft describes what the software does. It needs legal review before launch,
          including rules for younger students and the name of the data controller.
        </Notice>
        <h2>What we store</h2>
        <ul>
          <li>
            Account details: your name, email address, chosen grade and a one-way hash of your
            password.
          </li>
          <li>Your activity: bookmarks, papers you viewed and papers you downloaded.</li>
          <li>
            Security records: sign-ins and account changes, with the IP address and browser used.
          </li>
        </ul>
        <h2>Why we store it</h2>
        <p>
          We use account details to sign you in, activity to fill your dashboard, and security
          records to protect accounts and investigate misuse. We do not show advertising or use
          third-party analytics.
        </p>
        <h2>Cookies</h2>
        <p>
          Paperly sets one cookie, which keeps you signed in. Your light or dark theme choice stays
          in your browser.
        </p>
        <h2>Your choices</h2>
        <p>
          You can change your details and sign out other devices in account settings. To request a
          copy of your data or have your account removed,{' '}
          <Link href="/contact" className="link">
            contact us
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
