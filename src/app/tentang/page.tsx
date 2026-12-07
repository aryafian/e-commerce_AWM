import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '@/components/Reveal';
import { StoreHeader } from '@/components/StoreHeader';

export const metadata: Metadata = {
  title: 'Tentang Kami | Kedai Seduh',
  description:
    'Cerita di balik Kedai Seduh: biji kopi single-origin nusantara dan cara memesan langsung tanpa akun.',
};

export default function TentangPage() {
  return (
    <div className="min-h-screen bg-[#F4EFEA] text-[#1A1411]">
      <StoreHeader activePath="/tentang" />

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
        <Reveal>
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#9A4D18] uppercase">
                Tentang Kedai Seduh
              </p>
              <h1 className="mt-2 text-4xl font-light tracking-tight text-[#1A1411] sm:text-5xl sm:leading-[1.08]">
                <span className="font-script-initial pr-1 text-6xl sm:text-7xl">K</span>
                opi Harian,
                <br />
                Tanpa Ribet.
              </h1>
              <p className="mt-6 text-sm leading-relaxed text-[#635B55] sm:text-base">
                Kedai Seduh menghadirkan pilihan biji kopi dari beberapa daerah di Indonesia
                seperti Aceh Gayo, Tana Toraja, Flores Manggarai, dan Bali Kintamani, lengkap
                dengan drip bag praktis serta alat seduh manual untuk meja rumah atau kantor Anda.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#635B55] sm:text-base">
                Kami merancang alur pemesanan tanpa login agar Anda bisa memilih beberapa
                produk sekaligus, mengisi alamat pengiriman, dan langsung menerima kode struk
                untuk memantau status pesanan.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/katalog"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] px-6 text-sm font-medium text-white transition-colors hover:from-[#5E493A] hover:to-[#3E2F24] sm:w-auto"
                >
                  Jelajahi Katalog
                </Link>
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#CFC6BD] bg-white px-6 text-sm font-medium text-[#1A1411] transition-colors hover:bg-[#F7F5F2] sm:w-auto"
                >
                  Kembali ke Beranda
                </Link>
              </div>
            </div>

            <div className="relative aspect-[4/4] overflow-hidden rounded-[24px] bg-[#22160F] sm:aspect-[5/4]">
              <img
                src="/images/editorial-pour.jpg"
                alt="Proses menyeduh kopi pour-over manual"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#1A1411]/35 via-transparent to-[#E58A36]/15"
              />
            </div>
          </div>
        </Reveal>

        <Reveal delayMs={100}>
          <section
            aria-label="Cara kerja pemesanan"
            className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-3"
          >
            <article className="rounded-[22px] border border-[#E8E2DC] bg-white p-6">
              <p className="text-xs font-semibold text-[#9A4D18]">01</p>
              <h2 className="mt-2 text-lg font-semibold text-[#1A1411]">
                Pilih Multi-Produk
              </h2>
              <p className="mt-2 text-sm text-[#635B55]">
                Campur biji kopi, drip bag, dan alat seduh dalam satu keranjang. Stok selalu
                disesuaikan langsung dengan database.
              </p>
            </article>

            <article className="rounded-[22px] border border-[#5E493A] bg-gradient-to-b from-[#BFB09E] via-[#8A7360] to-[#4E3C2F] p-6 text-white">
              <p className="text-xs font-semibold text-white/90">02</p>
              <h2 className="mt-2 text-lg font-semibold">Kirim Tanpa Login</h2>
              <p className="mt-2 text-sm text-white/90">
                Isi nama, nomor WhatsApp, dan alamat pengiriman tanpa perlu membuat akun atau
                mengingat kata sandi.
              </p>
            </article>

            <article className="rounded-[22px] border border-[#E8E2DC] bg-white p-6">
              <p className="text-xs font-semibold text-[#9A4D18]">03</p>
              <h2 className="mt-2 text-lg font-semibold text-[#1A1411]">
                Pantau Lewat Kode Struk
              </h2>
              <p className="mt-2 text-sm text-[#635B55]">
                Setiap pesanan menghasilkan kode unik yang bisa dibuka kapan saja lewat menu
                Cek Pesanan untuk melihat status terbaru.
              </p>
            </article>
          </section>
        </Reveal>
      </main>
    </div>
  );
}
