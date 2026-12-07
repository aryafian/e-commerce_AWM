'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { AwmBar } from './AwmBar';
import {
  getCartSnapshot,
  getServerCartSnapshot,
  subscribeCart,
} from '@/lib/cart-storage';

interface StoreHeaderProps {
  activePath?: '/' | '/katalog' | '/tentang' | '/cek-pesanan' | '/admin';
  onCartClick?: () => void;
}

export function StoreHeader({ activePath, onCartClick }: StoreHeaderProps = {}) {
  const quantities = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getServerCartSnapshot
  );

  const totalItems = Object.values(quantities).reduce((sum, q) => sum + q, 0);

  function linkClass(href: string) {
    const active = activePath === href;
    return `inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium transition-colors sm:text-sm ${
      active ? 'bg-[#1A1411] text-white' : 'text-[#1A1411] hover:bg-white'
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
          <Link href="/cek-pesanan" className={linkClass('/cek-pesanan')}>
            Cek Pesanan
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {totalItems > 0 ? (
            onCartClick ? (
              <button
                type="button"
                onClick={onCartClick}
                aria-label={`Buka keranjang (${totalItems} item)`}
                className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#1A1411]/35 bg-transparent text-[#1A1411] transition-colors hover:bg-[#1A1411]/5"
              >
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                  <path d="M2 3h3l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.5L21.5 7H6.2" />
                </svg>
                <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#9A4D18] px-1 text-[11px] font-bold text-white tabular-nums">
                  {totalItems}
                </span>
              </button>
            ) : (
              <Link
                href="/katalog#checkout"
                aria-label={`Buka keranjang (${totalItems} item)`}
                className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#1A1411]/35 bg-transparent text-[#1A1411] transition-colors hover:bg-[#1A1411]/5"
              >
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                  <path d="M2 3h3l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.5L21.5 7H6.2" />
                </svg>
                <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#9A4D18] px-1 text-[11px] font-bold text-white tabular-nums">
                  {totalItems}
                </span>
              </Link>
            )
          ) : (
            <Link
              href="/katalog"
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-[#1A1411]/35 bg-transparent px-4 text-xs font-semibold text-[#1A1411] transition-colors hover:bg-[#1A1411]/5 sm:text-sm"
            >
              <span>Pesan</span>
              <span aria-hidden="true">→</span>
            </Link>
          )}

          <Link
            href="/admin"
            aria-label="Masuk akun / Panel Admin"
            title="Masuk akun / Panel Admin"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border transition-colors ${
              activePath === '/admin'
                ? 'border-[#1A1411] bg-[#1A1411] text-white'
                : 'border-[#1A1411]/30 bg-transparent text-[#1A1411] hover:bg-[#1A1411]/5'
            }`}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
            </svg>
          </Link>
        </div>
      </div>

      <AwmBar />
    </header>
  );
}
