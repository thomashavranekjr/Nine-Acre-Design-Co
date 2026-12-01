import type { Metadata } from 'next';
import { Fraunces, Instrument_Sans, Josefin_Sans } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({ subsets: ['latin'], axes: ['opsz'], variable: '--font-fraunces', display: 'swap' });
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument', display: 'swap' });
const josefin = Josefin_Sans({ subsets: ['latin'], weight: '700', variable: '--font-josefin', display: 'swap' });

export const metadata: Metadata = {
  title: 'Nine Acre Design Co.',
  description: 'Elegant solutions for meaningful problems.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${instrument.variable} ${josefin.variable}`}>
      <body>{children}</body>
    </html>
  );
}
