import type { Metadata } from 'next';
import { IBM_Plex_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import './experience.css';
import { QueryProvider } from '@/components/QueryProvider';

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-sans',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-mono',
});

export const metadata: Metadata = {
  title: 'CoalFlow · Coal Allocation, Dispatch & Gate Operations',
  description:
    'Fair monthly coal allocation, rolling quota ledger, truck pass verification, weighbridge settlement, and driver complaint routing.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
