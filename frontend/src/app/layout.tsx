import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FindSwarm AI — Autonomous Campus Lost & Found Detective',
  description:
    '4-Agent Multimodal Campus Lost & Found Detective powered by Gemini 2.5 Flash for BESTIU Campus',
  applicationName: 'FindSwarm AI',
  keywords: [
    'FindSwarm AI',
    'Campus Lost and Found',
    'Multi-Agent AI',
    'Gemini 2.5 Flash',
    'Anti-Fraud Verification',
    'BESTIU',
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased selection:bg-sky-500/30 selection:text-sky-200">
        {children}
      </body>
    </html>
  );
}
