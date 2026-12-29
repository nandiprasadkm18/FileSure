import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/500.css';
import '@fontsource/eb-garamond/600.css';
import '@fontsource/eb-garamond/700.css';
import type { Metadata } from 'next';
import './globals.css';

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
    <html lang="en">
      <body
        className="min-h-screen antialiased selection:bg-[#e9f3f0] selection:text-[#114237]"
        style={{ fontFamily: '"EB Garamond", Georgia, "Times New Roman", serif' }}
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
