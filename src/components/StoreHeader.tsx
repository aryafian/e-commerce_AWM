'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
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

const NAV_LINKS = [
  { href: '/', label: 'Beranda' },
  { href: '/katalog', label: 'Katalog' },
  { href: '/tentang', label: 'Tentang' },
  { href: '/cek-pesanan', label: 'Cek Pesanan' },
] as const;

export function StoreHeader({ activePath, onCartClick }: StoreHeaderProps = {}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const quantities = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getServerCartSnapshot
  );

  const totalItems = Object.values(quantities).reduce((sum, q) => sum + q, 0);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  function linkClass(href: string) {
    const active = activePath === href;
    return `inline-flex min-h-[40px] items-center justify-center rounded-full px-3.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] text-white'
        : 'text-[#1A1411] hover:bg-white'
    }`;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E2DC] bg-white/95 shadow-[0_4px_20px_rgba(26,20,17,0.04)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-8">
        <Link
          href="/"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-base font-medium tracking-tight text-[#1A1411]"
        >
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full bg-[#9A4D18]"
          />
          <span>Kedai Seduh</span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Navigasi toko"
          className="hidden items-center gap-1 rounded-full border border-[#E8E2DC] bg-[#F7F5F2] px-2 py-1 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className={linkClass(item.href)}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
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
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#1A1411]/35 bg-transparent px-4 text-xs font-semibold text-[#1A1411] transition-colors hover:bg-[#1A1411]/5 sm:px-5 sm:text-sm"
            >
              Pesan
            </Link>
          )}

          <Link
            href="/admin"
            aria-label="Masuk akun / Panel Admin"
            title="Masuk akun / Panel Admin"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border transition-colors ${
              activePath === '/admin'
                ? 'border-[#5E493A] bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] text-white'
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

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Buka menu navigasi"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#1A1411]/30 bg-transparent px-3.5 text-xs font-semibold text-[#1A1411] hover:bg-[#1A1411]/5 md:hidden"
          >
            {mobileMenuOpen ? 'Tutup' : 'Menu'}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navigasi mobile"
          className="border-t border-[#E8E2DC] bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1.5">
            {NAV_LINKS.map((item) => {
              const active = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] text-white'
                      : 'bg-[#F7F5F2] text-[#1A1411] hover:bg-[#ECE5DE]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      <AwmBar />
    </header>
  );
}
