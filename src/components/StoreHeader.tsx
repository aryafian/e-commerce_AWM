'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AwmBar } from './AwmBar';

export function StoreHeader() {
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

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E2DC] bg-white/95 shadow-[0_4px_20px_rgba(26,20,17,0.04)] backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex flex-col rounded-lg py-1 focus-visible:outline-2"
        >
          <span className="text-lg font-semibold tracking-tight text-[#1A1411] sm:text-xl">
            Kedai Seduh
          </span>
          <span className="text-xs text-[#635B55]">
            Kopi nusantara & alat seduh
          </span>
        </Link>

        <nav aria-label="Navigasi toko" className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setLookupOpen((prev) => !prev);
              setLookupError('');
            }}
            aria-expanded={lookupOpen}
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#CFC6BD] bg-white px-4 text-sm font-medium text-[#1A1411] transition-colors hover:bg-[#F7F5F2]"
          >
            Cek Pesanan
          </button>
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#1A1411] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3B2A20]"
          >
            Panel Admin
          </Link>
        </nav>
      </div>

      {lookupOpen && (
        <div className="border-t border-[#E4D8D1] bg-[#F7EDE8]">
          <form
            onSubmit={handleLookupSubmit}
            className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-6"
          >
            <label
              htmlFor="header-order-code"
              className="text-sm font-medium text-[#1E2B45]"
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
                placeholder="Contoh: KS-261207-A1B2C3"
                className="min-h-[44px] flex-1 rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-[#1E2B45] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2C3E60]"
              >
                Lihat
              </button>
            </div>
            {lookupError && (
              <p role="alert" className="text-sm font-medium text-[#C93644]">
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
