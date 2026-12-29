import type { Metadata } from 'next';
import { EB_Garamond } from 'next/font/google';
import './globals.css';

const ebGaramond = EB_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-garamond',
});

export const metadata: Metadata = {
  title: 'FileSure Company Search — Registry Lookup',
  description:
    'Search Indian companies by registered name, former name, or 21-character CIN with typo tolerance and instant disambiguation.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={ebGaramond.variable}>
      <body
        className="min-h-screen antialiased selection:bg-[#e9f3f0] selection:text-[#114237]"
        style={{ fontFamily: 'var(--font-garamond), Georgia, "Times New Roman", serif' }}
      >
        <div
          aria-hidden="true"
          className="ambient-backdrop pointer-events-none fixed inset-0 -z-10"
        />
        {children}
      </body>
    </html>
  );
}
