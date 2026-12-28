import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import './experience.css';
import { QueryProvider } from '@/components/QueryProvider';
import { PortalSessionProvider } from '@/components/PortalSessionProvider';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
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
      data-theme="dark"
      data-scroll-behavior="smooth"
      className={plusJakartaSans.variable}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('coalflow-theme');var m=(t==='light')?'light':'dark';document.documentElement.dataset.theme=m;document.documentElement.style.colorScheme=m;var r=localStorage.getItem('coalflow-rail');document.documentElement.dataset.rail=(r==='compact')?'compact':'open';}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] antialiased">
        <QueryProvider>
          <PortalSessionProvider>{children}</PortalSessionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
