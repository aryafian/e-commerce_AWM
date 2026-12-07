'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AwmBar } from './AwmBar';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  formatDateTime,
  formatRupiah,
} from '@/lib/format';
import { createBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase/client';
import type { OrderReceipt } from '@/lib/types';

interface OrderReceiptClientProps {
  initialReceipt: OrderReceipt | null;
  requestedCode: string;
  loadError: string | null;
}

export function OrderReceiptClient({
  initialReceipt,
  requestedCode,
  loadError,
}: OrderReceiptClientProps) {
  const [receipt, setReceipt] = useState<OrderReceipt | null>(initialReceipt);
  const [copied, setCopied] = useState(false);

  const receiptCode = receipt?.code;
  const receiptStatus = receipt?.status;

  // Refresh receipt when admin updates status (polling lightly because anon cannot subscribe to orders RLS).
  useEffect(() => {
    if (!receiptCode || receiptStatus === 'selesai' || receiptStatus === 'dibatalkan') {
      return;
    }
    if (!isSupabaseConfigured()) return;

    const timer = setInterval(async () => {
      if (document.hidden) return;
      const supabase = createBrowserSupabase();
      const { data } = await supabase.rpc('get_order_by_code', {
        p_code: receiptCode,
      });
      if (data) {
        setReceipt(data as OrderReceipt);
      }
    }, 8000);

    return () => clearInterval(timer);
  }, [receiptCode, receiptStatus]);

  async function copyCode() {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (loadError) {
    return (
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
        <div
          role="alert"
          className="rounded-xl border border-[#E7B6BC] bg-[#FBE9EB] p-6 text-sm text-[#9E222F]"
        >
          <h1 className="text-lg font-bold">Gagal memuat pesanan</h1>
          <p className="mt-1">{loadError}</p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-[#1E2B45] bg-white px-4 text-sm font-semibold text-[#1E2B45]"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </main>
    );
  }

  if (!receipt) {
    return (
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
        <div className="rounded-xl border border-[#E4D8D1] bg-white p-6">
          <h1 className="text-xl font-bold text-[#1E2B45]">
            Pesanan tidak ditemukan
          </h1>
          <p className="mt-2 text-sm text-[#5B6472]">
            Tidak ada pesanan dengan kode <span className="font-semibold text-[#1E2B45]">{requestedCode}</span>.
            Periksa kembali huruf dan angka pada kode struk Anda.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[#1E2B45] px-4 text-sm font-semibold text-white hover:bg-[#2C3E60]"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <div className="overflow-hidden rounded-xl border border-[#E4D8D1] bg-white">
        <AwmBar />

        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4D8D1] pb-4">
            <div>
              <p className="text-xs font-medium text-[#5B6472]">Kode Pesanan</p>
              <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[#1E2B45] tabular-nums">
                {receipt.code}
              </h1>
              <p className="mt-1 text-xs text-[#5B6472]">
                Dibuat pada {formatDateTime(receipt.created_at)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${ORDER_STATUS_STYLES[receipt.status]}`}
              >
                {ORDER_STATUS_LABELS[receipt.status]}
              </span>
              <button
                type="button"
                onClick={copyCode}
                className="min-h-[44px] rounded-lg border border-[#C9B8AE] bg-white px-3 text-xs font-semibold text-[#1E2B45] hover:bg-[#F7EDE8]"
              >
                {copied ? 'Tersalin' : 'Salin Kode'}
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 border-b border-[#E4D8D1] py-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#5B6472]">Pemesan</dt>
              <dd className="font-semibold text-[#1E2B45]">{receipt.customer_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#5B6472]">Nomor HP</dt>
              <dd className="font-medium text-[#1E2B45] tabular-nums">
                {receipt.customer_phone}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#5B6472]">Alamat Pengiriman</dt>
              <dd className="text-[#1E2B45]">{receipt.shipping_address}</dd>
            </div>
            {receipt.note && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#5B6472]">Catatan</dt>
                <dd className="text-[#1E2B45]">{receipt.note}</dd>
              </div>
            )}
          </dl>

          <div className="py-4">
            <h2 className="mb-3 text-sm font-bold text-[#1E2B45]">
              Rincian Produk ({receipt.total_items} item)
            </h2>
            <ul className="divide-y divide-[#E4D8D1]">
              {receipt.items.map((item, idx) => (
                <li
                  key={`${item.product_name}-${idx}`}
                  className="flex items-center justify-between gap-4 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#1E2B45]">{item.product_name}</p>
                    <p className="text-xs text-[#5B6472] tabular-nums">
                      {item.quantity} x {formatRupiah(item.unit_price)}
                    </p>
                  </div>
                  <span className="font-semibold text-[#1E2B45] tabular-nums">
                    {formatRupiah(item.subtotal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between border-t border-[#E4D8D1] pt-4">
            <span className="text-sm font-semibold text-[#1E2B45]">Total Pembayaran</span>
            <span className="text-xl font-bold text-[#C93644] tabular-nums">
              {formatRupiah(receipt.total_amount)}
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4D8D1] pt-4">
            <p className="text-xs text-[#5B6472]">
              Simpan kode pesanan di atas untuk memantau status pesanan Anda.
            </p>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1E2B45] px-4 text-sm font-semibold text-white hover:bg-[#2C3E60]"
            >
              Pesan Lagi
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
