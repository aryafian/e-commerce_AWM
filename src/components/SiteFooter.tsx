import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="bg-white px-4 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-12">
      <div className="mx-auto max-w-6xl rounded-[28px] border border-[#E8E2DC] bg-[#F7F5F2] px-6 py-10 sm:px-10 sm:py-12">
        {/* Top CTA row */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#E8E2DC] pb-10 md:flex-row md:items-center">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#1A1411] sm:text-2xl">
              Pesan kopi pilihan Anda hari ini
            </h2>
            <p className="mt-1.5 text-sm text-[#635B55]">
              Tanpa perlu mendaftar akun. Pilih produk, isi alamat pengiriman, dan pantau status pesanan.
            </p>
          </div>

          <Link
            href="/katalog"
            className="inline-flex min-h-[48px] shrink-0 items-center gap-3 self-start rounded-full bg-[#1A1411] py-1.5 pr-1.5 pl-5 text-sm font-semibold text-white transition-colors hover:bg-[#3B2A20] md:self-auto"
          >
            <span>Pesan Sekarang</span>
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#1A1411]"
            >
              →
            </span>
          </Link>
        </div>

        {/* Middle brand + real link columns */}
        <div className="grid grid-cols-1 gap-10 border-b border-[#E8E2DC] py-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-[#1A1411]"
            >
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full bg-[#9A4D18]"
              />
              <span>Kedai Seduh</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#635B55]">
              Biji kopi nusantara, drip bag praktis, dan alat seduh manual dengan alur pemesanan cepat tanpa login.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#635B55] uppercase">
              Toko
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Beranda
                </Link>
              </li>
              <li>
                <Link href="/katalog" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Katalog Lengkap
                </Link>
              </li>
              <li>
                <Link href="/#koleksi" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Koleksi Terbaru
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#635B55] uppercase">
              Informasi
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/tentang" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Tentang Kami
                </Link>
              </li>
              <li>
                <Link href="/cek-pesanan" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Cek Pesanan
                </Link>
              </li>
              <li>
                <Link href="/katalog#checkout" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Form Pemesanan
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#635B55] uppercase">
              Pengelola
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/admin" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Dashboard Admin
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="text-[#1A1411] hover:text-[#9A4D18]">
                  Masuk Admin
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright row */}
        <div className="flex flex-col justify-between gap-3 pt-8 text-xs text-[#635B55] sm:flex-row sm:items-center">
          <p>&copy; 2026 Kedai Seduh. Tes Teknis PT Amarta Wiraguna Mandiri.</p>
          <p>Guest Checkout &amp; Real-time Order Dashboard</p>
        </div>
      </div>
    </footer>
  );
}
