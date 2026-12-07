'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AwmBar } from './AwmBar';

interface StoreHeaderProps {
  activePath?: '/' | '/katalog' | '/tentang' | '/admin';
}

export function StoreHeader({ activePath }: StoreHeaderProps = {}) {
  const router = useRouter();
  const [lookupOpen, setLookupOpen] = useState(false);
  const [orderCode, setOrderCode] = useState('');
  const [lookupError, setLookupError] = useState('');

  function handleLookupSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = orderCode.trim().toUpperCase();
    if (!cleaned) {
      setLookupError('Masukkan kode pesanan terlebih dahulu.');
      return;
    }
    setLookupError('');
    setLookupOpen(false);
    router.push(`/pesanan/${encodeURIComponent(cleaned)}`);
  }

  function linkClass(href: string) {
    const active = activePath === href;
    return `inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium transition-colors sm:text-sm ${
      active
        ? 'bg-[#1A1411] text-white'
        : 'text-[#1A1411] hover:bg-white'
    }`;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E2DC] bg-white/95 shadow-[0_4px_20px_rgba(26,20,17,0.04)] backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 text-base font-medium tracking-tight text-[#1A1411]"
        >
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full bg-[#9A4D18]"
          />
          <span>Kedai Seduh</span>
        </Link>

        <nav
          aria-label="Navigasi toko"
          className="flex flex-wrap items-center gap-1 rounded-full border border-[#E8E2DC] bg-[#F7F5F2] px-2 py-1"
        >
          <Link href="/" className={linkClass('/')}>
            Beranda
          </Link>
          <Link href="/katalog" className={linkClass('/katalog')}>
            Katalog
          </Link>
          <Link href="/tentang" className={linkClass('/tentang')}>
            Tentang
          </Link>
          <button
            type="button"
            onClick={() => {
              setLookupOpen((prev) => !prev);
              setLookupError('');
            }}
            aria-expanded={lookupOpen}
            className="inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium text-[#1A1411] transition-colors hover:bg-white sm:text-sm"
          >
            Cek Pesanan
          </button>
          <Link href="/admin" className={linkClass('/admin')}>
            Admin
          </Link>
        </nav>

        <Link
          href="/katalog"
          className="hidden min-h-[44px] items-center gap-3 rounded-full bg-[#1A1411] py-1 pr-1.5 pl-4 text-xs font-semibold text-white transition-colors hover:bg-[#3B2A20] sm:inline-flex sm:text-sm"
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

      {lookupOpen && (
        <div className="border-t border-[#E8E2DC] bg-[#F7F5F2]">
          <form
            onSubmit={handleLookupSubmit}
            className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-8"
          >
            <label
              htmlFor="header-order-code"
              className="text-sm font-medium text-[#1A1411]"
            >
              Kode pesanan:
            </label>
            <div className="flex flex-1 gap-2 sm:max-w-md">
              <input
                id="header-order-code"
                type="text"
                autoFocus
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setLookupOpen(false);
                  }
                }}
                placeholder="Contoh: KS-261207-A1B2C3D4"
                className="min-h-[44px] flex-1 rounded-full border border-[#CFC6BD] bg-white px-4 text-sm text-[#1A1411] placeholder:text-[#635B55]"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-full bg-[#1A1411] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#3B2A20]"
              >
                Lihat
              </button>
            </div>
            {lookupError && (
              <p role="alert" className="text-sm font-medium text-[#9E222F]">
                {lookupError}
              </p>
            )}
          </form>
        </div>
      )}

      <AwmBar />
    </header>
  );
}
