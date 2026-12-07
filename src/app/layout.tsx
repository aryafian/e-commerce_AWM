import type { Metadata } from 'next';
import { Pinyon_Script, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const pinyonScript = Pinyon_Script({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-script',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Kedai Seduh | Kopi Nusantara & Alat Seduh',
  description:
    'Pesan biji kopi nusantara, drip bag, dan alat seduh manual langsung tanpa perlu membuat akun.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${pinyonScript.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-[#1A1411]">
        {children}
      </body>
    </html>
  );
}
