import { Mukta } from 'next/font/google';

// One family for Devanagari and Latin. globals.css names it in --font-sans.
export const mukta = Mukta({
  weight: ['400', '600', '800'],
  subsets: ['devanagari', 'latin'],
  display: 'swap',
  variable: '--font-mukta',
});
