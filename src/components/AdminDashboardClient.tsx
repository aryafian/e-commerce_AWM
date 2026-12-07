'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AwmBar } from './AwmBar';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  formatDateTime,
  formatRupiah,
  formatShortDate,
} from '@/lib/format';
import { createBrowserSupabase } from '@/lib/supabase/client';
import type { Order, OrderStatus } from '@/lib/types';

interface AdminDashboardClientProps {
  initialOrders: Order[];
  adminEmail: string;
  serverNowIso: string;
}

type StatusFilter = 'semua' | OrderStatus;
type RealtimeState = 'connecting' | 'live' | 'disconnected';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'baru', label: 'Baru' },
  { value: 'diproses', label: 'Diproses' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
];

const REALTIME_LABELS: Record<RealtimeState, { label: string; dotClass: string }> = {
  connecting: { label: 'Menghubungkan', dotClass: 'bg-[#D97706]' },
  live: { label: 'Live', dotClass: 'bg-[#15803D]' },
  disconnected: { label: 'Terputus', dotClass: 'bg-[#C93644]' },
};

const emptySubscribe = () => () => {};

function getJakartaDateKey(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export function AdminDashboardClient({
  initialOrders,
  adminEmail,
  serverNowIso,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [search, setSearch] = useState('');
  const [realtimeState, setRealtimeState] = useState<RealtimeState>('connecting');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    const supabase = createBrowserSupabase();

    async function fetchSingleOrder(orderId: string) {
      const { data } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('id', orderId)
        .maybeSingle();

      if (!data) return;
      const hydrated = data as Order;
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === hydrated.id);
        if (exists) {
          return prev.map((o) => (o.id === hydrated.id ? hydrated : o));
        }
        return [hydrated, ...prev];
      });
    }

    const channel = supabase
      .channel('admin-orders-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        (payload) => {
          const newOrder = payload.new as Order;
          setHighlightedId(newOrder.id);
          setTimeout(() => {
            setHighlightedId((curr) => (curr === newOrder.id ? null : curr));
          }, 2500);
          void fetchSingleOrder(newOrder.id);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders' },
        (payload) => {
          const updated = payload.new as Order;
          setOrders((prev) =>
            prev.map((o) =>
              o.id === updated.id
                ? { ...o, ...updated, order_items: o.order_items }
                : o
            )
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'order_items' },
        (payload) => {
          const item = payload.new as { order_id?: string };
          if (item.order_id) {
            void fetchSingleOrder(item.order_id);
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeState('live');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeState('disconnected');
        } else if (status === 'CLOSED') {
          setRealtimeState('disconnected');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const summary = useMemo(() => {
    const todayKey = getJakartaDateKey(serverNowIso);
    let pendingCount = 0;
    let todayRevenue = 0;
    let todayOrders = 0;
    let totalRevenue = 0;
    let totalUnits = 0;

    for (const order of orders) {
      if (order.status === 'baru' || order.status === 'diproses') {
        pendingCount += 1;
      }
      if (order.status !== 'dibatalkan') {
        totalRevenue += Number(order.total_amount);
        totalUnits += Number(order.total_items);
        if (getJakartaDateKey(order.created_at) === todayKey) {
          todayRevenue += Number(order.total_amount);
          todayOrders += 1;
        }
      }
    }

    return {
      pendingCount,
      todayRevenue,
      todayOrders,
      totalRevenue,
      totalUnits,
    };
  }, [orders, serverNowIso]);

  const dailySalesData = useMemo(() => {
    const days: { key: string; label: string; revenue: number; count: number }[] = [];
    const now = new Date(serverNowIso);

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString();
      days.push({
        key: getJakartaDateKey(iso),
        label: formatShortDate(iso),
        revenue: 0,
        count: 0,
      });
    }

    const byKey = new Map(days.map((d) => [d.key, d]));

    for (const order of orders) {
      if (order.status === 'dibatalkan') continue;
      const key = getJakartaDateKey(order.created_at);
      const bucket = byKey.get(key);
      if (bucket) {
        bucket.revenue += Number(order.total_amount);
        bucket.count += 1;
      }
    }

    return days;
  }, [orders, serverNowIso]);

  const topProducts = useMemo(() => {
    const totals = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const order of orders) {
      if (order.status === 'dibatalkan') continue;
      for (const item of order.order_items ?? []) {
        const existing = totals.get(item.product_name) ?? {
          name: item.product_name,
          qty: 0,
          revenue: 0,
        };
        existing.qty += Number(item.quantity);
        existing.revenue += Number(item.subtotal);
        totals.set(item.product_name, existing);
      }
    }

    return Array.from(totals.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'semua' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.code.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.customer_phone.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setActionError(null);
    setUpdatingId(orderId);
    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase.rpc('set_order_status', {
        p_order_id: orderId,
        p_status: nextStatus,
      });

      if (error) {
        setActionError(`Gagal memperbarui status pesanan: ${error.message}`);
        return;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
      setConfirmCancelId(null);
    } catch {
      setActionError('Terjadi gangguan jaringan saat mengubah status pesanan.');
    } finally {
      setUpdatingId(null);
    }
  }

  function handleExportCsv() {
    const headers = [
      'Kode Pesanan',
      'Waktu',
      'Nama Pemesan',
      'Nomor HP',
      'Status',
      'Jumlah Item',
      'Total (IDR)',
      'Produk',
    ];

  const rows = filteredOrders.map((order) => {
      const itemsText = (order.order_items ?? [])
        .map((i) => `${i.product_name} (${i.quantity})`)
        .join('; ');
      return [
        order.code,
        formatDateTime(order.created_at),
        order.customer_name,
        order.customer_phone,
        ORDER_STATUS_LABELS[order.status],
        String(order.total_items),
        String(order.total_amount),
        itemsText,
      ]
        .map((cell) => {
          // Neutralize spreadsheet formula triggers (=, +, -, @, tab, CR) on untrusted guest input.
          const safe = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(',');
    });

    const csv = `\uFEFF${[headers.join(','), ...rows].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `transaksi-kedai-seduh-${getJakartaDateKey(new Date().toISOString())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    router.push('/admin/login');
    router.refresh();
  }

  const hasChartRevenue = dailySalesData.some((d) => d.revenue > 0);
  const maxProductQty = topProducts[0]?.qty ?? 1;
  const rtBadge = REALTIME_LABELS[realtimeState];

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#1A1411]">
      <header className="sticky top-0 z-40 border-b border-[#E8E2DC] bg-white/95 shadow-[0_4px_20px_rgba(26,20,17,0.04)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-lg font-bold text-[#1E2B45] sm:text-xl">
                Dashboard Admin Kedai Seduh
              </h1>
              <p className="text-xs text-[#5B6472]">Masuk sebagai {adminEmail}</p>
            </div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4D8D1] bg-[#FBF6F3] px-2.5 py-1 text-xs font-semibold text-[#1E2B45]"
              title="Status koneksi Supabase Realtime"
            >
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${rtBadge.dotClass}`} />
              {rtBadge.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[#C9B8AE] bg-white px-3.5 text-sm font-medium text-[#1E2B45] hover:bg-[#F7EDE8]"
            >
              Lihat Toko
            </Link>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredOrders.length === 0}
              className="min-h-[44px] rounded-lg border border-[#C9B8AE] bg-white px-3.5 text-sm font-medium text-[#1E2B45] hover:bg-[#F7EDE8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] rounded-lg bg-[#1E2B45] px-3.5 text-sm font-semibold text-white hover:bg-[#2C3E60]"
            >
              Keluar
            </button>
          </div>
        </div>
        <AwmBar />
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-[#E7B6BC] bg-[#FBE9EB] px-4 py-3 text-sm font-medium text-[#9E222F]"
          >
            {actionError}
          </div>
        )}

        {/* Summary metrics derived directly from live orders */}
        <section
          aria-label="Ringkasan penjualan"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div
            className={`rounded-xl border p-4 ${
              summary.pendingCount > 0
                ? 'border-[#C93644] bg-white'
                : 'border-[#E4D8D1] bg-white'
            }`}
          >
            <p className="text-xs font-semibold text-[#5B6472]">
              Pesanan Perlu Diproses
            </p>
            <p
              className={`mt-1 text-3xl font-bold tabular-nums ${
                summary.pendingCount > 0 ? 'text-[#C93644]' : 'text-[#1E2B45]'
              }`}
            >
              {summary.pendingCount}
            </p>
            <p className="mt-1 text-xs text-[#5B6472]">
              Status Baru atau Diproses
            </p>
          </div>

          <div className="rounded-xl border border-[#E4D8D1] bg-white p-4">
            <p className="text-xs font-semibold text-[#5B6472]">
              Pendapatan Hari Ini
            </p>
            <p className="mt-1 text-3xl font-bold text-[#1E2B45] tabular-nums">
              {formatRupiah(summary.todayRevenue)}
            </p>
            <p className="mt-1 text-xs text-[#5B6472] tabular-nums">
              {summary.todayOrders} transaksi hari ini (non-batal)
            </p>
          </div>

          <div className="rounded-xl border border-[#E4D8D1] bg-white p-4">
            <p className="text-xs font-semibold text-[#5B6472]">
              Total Pendapatan Terkumpul
            </p>
            <p className="mt-1 text-3xl font-bold text-[#1E2B45] tabular-nums">
              {formatRupiah(summary.totalRevenue)}
            </p>
            <p className="mt-1 text-xs text-[#5B6472] tabular-nums">
              {summary.totalUnits} unit produk terjual
            </p>
          </div>
        </section>

        {/* Visual charts answering concrete operational questions */}
        <section
          aria-label="Grafik penjualan"
          className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]"
        >
          <div className="rounded-xl border border-[#E4D8D1] bg-white p-5">
            <h2 className="text-base font-bold text-[#1E2B45]">
              Berapa omzet harian dalam 7 hari terakhir?
            </h2>
            <p className="mt-0.5 text-xs text-[#5B6472]">
              Hanya menghitung pesanan aktif (tidak termasuk yang dibatalkan).
            </p>

            {!hasChartRevenue ? (
              <div className="mt-4 flex h-56 items-center justify-center rounded-lg border border-dashed border-[#C9B8AE] bg-[#FBF6F3] p-4 text-center text-sm text-[#5B6472]">
                Belum ada transaksi dalam 7 hari terakhir. Grafik akan terisi otomatis saat pesanan masuk.
              </div>
            ) : (
              <div className="mt-4 h-60 w-full">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dailySalesData}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4D8D1" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#5B6472', fontSize: 12 }}
                        axisLine={{ stroke: '#E4D8D1' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#5B6472', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={68}
                        tickFormatter={(val: number) =>
                          val >= 1000 ? `${Math.round(val / 1000)}rb` : String(val)
                        }
                      />
                      <Tooltip
                        formatter={(value) => [
                          formatRupiah(Number(value ?? 0)),
                          'Omzet',
                        ]}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #C9B8AE',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="revenue" fill="#5E493A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#E4D8D1] bg-white p-5">
            <h2 className="text-base font-bold text-[#1E2B45]">
              Produk apa yang paling banyak dipesan?
            </h2>
            <p className="mt-0.5 text-xs text-[#5B6472]">
              5 produk teratas berdasarkan jumlah unit terjual.
            </p>

            {topProducts.length === 0 ? (
              <div className="mt-4 flex h-56 items-center justify-center rounded-lg border border-dashed border-[#C9B8AE] bg-[#FBF6F3] p-4 text-center text-sm text-[#5B6472]">
                Belum ada produk terjual.
              </div>
            ) : (
              <ul className="mt-4 space-y-3.5">
                {topProducts.map((item) => {
                  const pct = Math.max(8, Math.round((item.qty / maxProductQty) * 100));
                  return (
                    <li key={item.name}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium text-[#1E2B45]">{item.name}</span>
                        <span className="shrink-0 text-xs font-semibold text-[#5B6472] tabular-nums">
                          {item.qty} unit
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F7F5F2]">
                        <div
                          className="h-full rounded-full bg-[#9A4D18]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#5B6472] tabular-nums">
                        {formatRupiah(item.revenue)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Detailed transaction table */}
        <section
          aria-label="Daftar transaksi"
          className="rounded-xl border border-[#E4D8D1] bg-white p-5"
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E2B45]">
                Daftar Transaksi Masuk
              </h2>
              <p className="text-xs text-[#5B6472] tabular-nums">
                Menampilkan {filteredOrders.length} dari {orders.length} pesanan
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div role="group" aria-label="Filter status pesanan" className="flex flex-wrap gap-1.5">
                {STATUS_FILTERS.map((f) => {
                  const active = statusFilter === f.value;
                  return (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setStatusFilter(f.value)}
                      aria-pressed={active}
                      className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#1E2B45] bg-[#1E2B45] text-white'
                          : 'border-[#C9B8AE] bg-white text-[#1E2B45] hover:bg-[#F7EDE8]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <label htmlFor="admin-order-search" className="sr-only">
                Cari kode atau nama pemesan
              </label>
              <input
                id="admin-order-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode / nama..."
                className="min-h-[44px] rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472] sm:w-52"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#C9B8AE] bg-[#FBF6F3] p-8 text-center">
              <p className="text-sm font-semibold text-[#1E2B45]">
                {orders.length === 0
                  ? 'Belum ada pesanan masuk.'
                  : 'Tidak ada pesanan yang cocok dengan filter saat ini.'}
              </p>
              <p className="mt-1 text-xs text-[#5B6472]">
                {orders.length === 0
                  ? 'Pesanan baru dari halaman toko akan langsung tampil di sini tanpa perlu memuat ulang halaman.'
                  : 'Ubah filter status atau hapus kata kunci pencarian.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E4D8D1] text-xs font-semibold text-[#5B6472]">
                      <th className="py-2.5 pr-4">Kode & Waktu</th>
                      <th className="py-2.5 pr-4">Pemesan</th>
                      <th className="py-2.5 pr-4">Produk Dipesan</th>
                      <th className="py-2.5 pr-4 text-right">Total</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4D8D1]">
                    {filteredOrders.map((order) => (
                      <tr
                        key={order.id}
                        className={
                          highlightedId === order.id ? 'animate-order-highlight' : ''
                        }
                      >
                        <td className="py-3 pr-4 align-top">
                          <Link
                            href={`/pesanan/${encodeURIComponent(order.code)}`}
                            className="font-semibold text-[#1E2B45] underline-offset-2 hover:underline tabular-nums"
                          >
                            {order.code}
                          </Link>
                          <p className="mt-0.5 text-xs text-[#5B6472]">
                            {formatDateTime(order.created_at)}
                          </p>
                        </td>
                        <td className="py-3 pr-4 align-top">
                          <p className="font-semibold text-[#1E2B45]">
                            {order.customer_name}
                          </p>
                          <p className="text-xs text-[#5B6472] tabular-nums">
                            {order.customer_phone}
                          </p>
                          <p className="mt-0.5 max-w-xs text-xs text-[#5B6472]">
                            {order.shipping_address}
                          </p>
                        </td>
                        <td className="py-3 pr-4 align-top">
                          <ul className="space-y-0.5 text-xs text-[#1E2B45]">
                            {(order.order_items ?? []).map((item, idx) => (
                              <li key={`${order.id}-${idx}`} className="tabular-nums">
                                {item.quantity}x {item.product_name}
                              </li>
                            ))}
                          </ul>
                          {order.note && (
                            <p className="mt-1 text-xs text-[#5B6472]">
                              Catatan: {order.note}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-right align-top font-bold text-[#1E2B45] tabular-nums">
                          {formatRupiah(order.total_amount)}
                        </td>
                        <td className="py-3 pr-4 align-top">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_STYLES[order.status]}`}
                          >
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                        </td>
                        <td className="py-3 text-right align-top">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {order.status === 'baru' && (
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() => handleStatusChange(order.id, 'diproses')}
                                className="min-h-[44px] rounded-lg bg-[#1E2B45] px-3 text-xs font-semibold text-white hover:bg-[#2C3E60] disabled:opacity-50"
                              >
                                Proses
                              </button>
                            )}
                            {order.status === 'diproses' && (
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() => handleStatusChange(order.id, 'selesai')}
                                className="min-h-[44px] rounded-lg bg-[#4D6875] px-3 text-xs font-semibold text-white hover:bg-[#3D5560] disabled:opacity-50"
                              >
                                Selesai
                              </button>
                            )}
                            {(order.status === 'baru' || order.status === 'diproses') &&
                              (confirmCancelId === order.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={updatingId === order.id}
                                    onClick={() => handleStatusChange(order.id, 'dibatalkan')}
                                    className="min-h-[44px] rounded-lg bg-[#C93644] px-3 text-xs font-semibold text-white hover:bg-[#B42F3C] disabled:opacity-50"
                                  >
                                    Ya, Batalkan
                                  </button>
                                  <button
                                    type="button"
                                    disabled={updatingId === order.id}
                                    onClick={() => setConfirmCancelId(null)}
                                    className="min-h-[44px] rounded-lg border border-[#C9B8AE] bg-white px-2.5 text-xs font-medium text-[#1E2B45] hover:bg-[#F7EDE8]"
                                  >
                                    Tidak
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={updatingId === order.id}
                                  onClick={() => setConfirmCancelId(order.id)}
                                  className="min-h-[44px] rounded-lg border border-[#E7B6BC] bg-white px-3 text-xs font-semibold text-[#C93644] hover:bg-[#FBE9EB] disabled:opacity-50"
                                >
                                  Batalkan
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list (prevents horizontal table overflow on narrow screens) */}
              <ul className="space-y-3 md:hidden">
                {filteredOrders.map((order) => (
                  <li
                    key={order.id}
                    className={`rounded-xl border border-[#E4D8D1] p-4 ${
                      highlightedId === order.id ? 'animate-order-highlight' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/pesanan/${encodeURIComponent(order.code)}`}
                          className="text-sm font-bold text-[#1E2B45] underline-offset-2 hover:underline tabular-nums"
                        >
                          {order.code}
                        </Link>
                        <p className="text-xs text-[#5B6472]">
                          {formatDateTime(order.created_at)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_STYLES[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>

                    <div className="mt-3 text-xs text-[#1E2B45]">
                      <p className="font-semibold">{order.customer_name}</p>
                      <p className="text-[#5B6472] tabular-nums">{order.customer_phone}</p>
                      <p className="mt-0.5 text-[#5B6472]">{order.shipping_address}</p>
                    </div>

                    <ul className="mt-3 space-y-0.5 border-t border-[#E4D8D1] pt-2 text-xs text-[#1E2B45]">
                      {(order.order_items ?? []).map((item, idx) => (
                        <li key={`${order.id}-m-${idx}`} className="tabular-nums">
                          {item.quantity}x {item.product_name}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4D8D1] pt-3">
                      <span className="text-base font-bold text-[#C93644] tabular-nums">
                        {formatRupiah(order.total_amount)}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {order.status === 'baru' && (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => handleStatusChange(order.id, 'diproses')}
                            className="min-h-[44px] rounded-lg bg-[#1E2B45] px-3.5 text-xs font-semibold text-white"
                          >
                            Proses
                          </button>
                        )}
                        {order.status === 'diproses' && (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => handleStatusChange(order.id, 'selesai')}
                            className="min-h-[44px] rounded-lg bg-[#4D6875] px-3.5 text-xs font-semibold text-white"
                          >
                            Selesai
                          </button>
                        )}
                        {(order.status === 'baru' || order.status === 'diproses') &&
                          (confirmCancelId === order.id ? (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() => handleStatusChange(order.id, 'dibatalkan')}
                                className="min-h-[44px] rounded-lg bg-[#C93644] px-3.5 text-xs font-semibold text-white"
                              >
                                Ya, Batalkan
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() => setConfirmCancelId(null)}
                                className="min-h-[44px] rounded-lg border border-[#C9B8AE] bg-white px-3 text-xs font-medium text-[#1E2B45]"
                              >
                                Tidak
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() => setConfirmCancelId(order.id)}
                              className="min-h-[44px] rounded-lg border border-[#E7B6BC] bg-white px-3.5 text-xs font-semibold text-[#C93644]"
                            >
                              Batalkan
                            </button>
                          ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
