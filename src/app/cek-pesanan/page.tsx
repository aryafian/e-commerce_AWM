'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Reveal } from '@/components/Reveal';
import { StoreHeader } from '@/components/StoreHeader';

export default function CekPesananPage() {
  const router = useRouter();
  const [orderCode, setOrderCode] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = orderCode.trim().toUpperCase();
    if (!cleaned) {
      setError('Masukkan kode pesanan terlebih dahulu.');
      return;
    }
    setError('');
    router.push(`/pesanan/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="min-h-screen bg-[#F4EFEA] text-[#1A1411]">
      <StoreHeader activePath="/cek-pesanan" />

      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-8 sm:py-20">
        <Reveal>
          <div className="rounded-[24px] border border-[#E8E2DC] bg-white p-6 shadow-[0_8px_28px_rgba(26,20,17,0.04)] sm:p-10">
            <p className="text-xs font-semibold tracking-wider text-[#9A4D18] uppercase">
              Lacak Tanpa Login
            </p>
            <h1 className="mt-2 text-3xl font-light tracking-tight text-[#1A1411] sm:text-4xl">
              <span className="font-script-initial pr-1 text-5xl">C</span>ek Status Pesanan
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#635B55]">
              Masukkan kode struk yang Anda terima setelah mengirim pesanan untuk melihat
              rincian item dan status pemrosesan terkini.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="order-code-input"
                  className="mb-1.5 block text-xs font-semibold text-[#1A1411]"
                >
                  Kode Pesanan
                </label>
                <input
                  id="order-code-input"
                  type="text"
                  autoFocus
                  value={orderCode}
                  onChange={(e) => {
                    setOrderCode(e.target.value);
                    setError('');
                  }}
                  placeholder="Contoh: KS-261207-A1B2C3D4"
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC6BD] bg-white px-4 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                />
                {error && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#9E222F]">
                    {error}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex min-h-[48px] items-center gap-3 rounded-full bg-[#1A1411] py-1.5 pr-1.5 pl-6 text-sm font-semibold text-white transition-colors hover:bg-[#3B2A20]"
                >
                  <span>Lihat Struk Pesanan</span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1A1411]"
                  >
                    →
                  </span>
                </button>

                <Link
                  href="/katalog"
                  className="inline-flex min-h-[48px] items-center rounded-full border border-[#CFC6BD] bg-white px-5 text-sm font-medium text-[#1A1411] hover:bg-[#F7F5F2]"
                >
                  Kembali ke Katalog
                </Link>
              </div>
            </form>
          </div>
        </Reveal>
      </main>
    </div>
  );
}
