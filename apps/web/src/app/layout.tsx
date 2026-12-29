import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/ui/toast';
import { getNonce } from '@/lib/session';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Paperly: past and model examination papers', template: '%s | Paperly' },
  description:
    'Find past and model examination papers by subject, grade, board and year, with marking schemes.',
};

/** Runs before first paint so the chosen theme never flashes. */
const themeScript = `(()=>{let t;try{t=localStorage.getItem('theme')}catch{}
document.documentElement.dataset.theme=t==='dark'||t==='light'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'})()`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={await getNonce()}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-60 rounded-control bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
