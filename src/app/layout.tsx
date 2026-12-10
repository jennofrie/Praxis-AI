import type { Metadata, Viewport } from 'next';
import { Geist_Mono, Inter } from 'next/font/google';
import './globals.css';

// Inter variable: the Motionsites display and UI face (light weights at large sizes, tight tracking).
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Praxis — the clinical workbench for NDIS allied health', template: '%s · Praxis' },
  description:
    'Praxis turns the participant record into evidence-locked NDIS reports. Outcome measures with reliable change, funding forecasts, compliance checks and a caseload agent for OTs, psychologists, physiotherapists and speech pathologists.',
  applicationName: 'Praxis',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0d110e' },
  ],
};

// Applies the saved theme before first paint, so the page never flashes.
const themeScript = `(function(){try{var t=localStorage.getItem('praxis-theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU" suppressHydrationWarning className={`${inter.variable} ${geistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
