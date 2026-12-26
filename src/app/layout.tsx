import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Twiggy Genie — AI Food Ordering over MCP',
  description: 'Order food safely from any AI assistant or Genie chat with hardcoded allergen, diet, and high-value guardrails.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
<html lang="en" className="dark" suppressHydrationWarning>
  <body suppressHydrationWarning className="bg-[#0B0E14] text-slate-100 antialiased selection:bg-orange-500/30 selection:text-orange-200">
        {children}
      </body>
    </html>
  );
}