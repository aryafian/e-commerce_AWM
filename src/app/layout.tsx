import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Kedai Seduh | Pesan Cepat Kopi Nusantara',
  description:
    'Pesan biji kopi nusantara, drip bag, dan alat seduh manual tanpa perlu membuat akun.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#FBF6F3] text-[#1E2B45]">
        {children}
      </body>
    </html>
  );
}
