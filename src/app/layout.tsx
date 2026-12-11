import type { Metadata, Viewport } from 'next';
import { Geist_Mono, Sora } from 'next/font/google';
import './globals.css';

// Sora variable (the NEURAL face). Fractional weights (424, 446, 506, 534 …) come from the
// variable axis, so the whole range is loaded rather than a few static cuts.
const sora = Sora({ subsets: ['latin'], variable: '--font-sora', display: 'block', weight: 'variable' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Praxis — Evidence-Grounded NDIS Reports', template: '%s · Praxis' },
  description:
    'Praxis turns the participant record into evidence-locked NDIS reports. Outcome measures with reliable change, funding forecasts, compliance checks and a caseload agent for OTs, psychologists, physiotherapists and speech pathologists.',
  applicationName: 'Praxis',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#03060c',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU" className={`${sora.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
