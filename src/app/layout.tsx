import type { Metadata } from 'next';
import { Geist, Manrope } from 'next/font/google';
import './globals.css';
import './experience.css';
import { QueryProvider } from '@/components/QueryProvider';

const display = Manrope({ subsets: ['latin'], variable: '--display' });
const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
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
      className={`${geistSans.variable} ${display.variable}`}
    >
      <body className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
