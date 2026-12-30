import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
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
        className="min-h-screen antialiased selection:bg-[#f6eef9] selection:text-[#622178]"
        style={{
          fontFamily:
            '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        }}
      >
        <div
          aria-hidden="true"
          className="plus-grid-backdrop pointer-events-none fixed inset-0 -z-20"
        />
        <div
          aria-hidden="true"
          className="ambient-backdrop pointer-events-none fixed inset-0 -z-10"
        />
        {children}
      </body>
    </html>
  );
}
