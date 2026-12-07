'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
import {
  CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  formatDateTime,
  formatRupiah,
  formatShortDate,
} from '@/lib/format';
import { createBrowserSupabase } from '@/lib/supabase/client';
import type { Order, OrderStatus, Product } from '@/lib/types';

interface AdminDashboardClientProps {
  initialOrders: Order[];
  initialProducts: Product[];
  adminEmail: string;
  serverNowIso: string;
}

type AdminSection = 'dashboard' | 'orders' | 'products' | 'analytics';
type DateRange = '7d' | '30d' | '90d' | 'all';
type StatusFilter = 'semua' | OrderStatus;
type RealtimeState = 'connecting' | 'live' | 'disconnected';

const DATE_RANGES: { value: DateRange; label: string; days: number | null }[] = [
  { value: '7d', label: '7d', days: 7 },
  { value: '30d', label: '30d', days: 30 },
  { value: '90d', label: '90d', days: 90 },
  { value: 'all', label: 'Semua', days: null },
];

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

const SECTION_TITLES: Record<AdminSection, string> = {
  dashboard: 'Dashboard',
  orders: 'Pesanan Masuk',
  products: 'Stok Produk',
  analytics: 'Analitik Penjualan',
};

const emptySubscribe = () => () => { };

function getJakartaDateKey(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function getInitials(email: string): string {
  const local = email.split('@')[0] ?? 'AD';
  return local.slice(0, 2).toUpperCase();
}

export function AdminDashboardClient({
  initialOrders,
  initialProducts,
  adminEmail,
  serverNowIso,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [search, setSearch] = useState('');
  const [realtimeState, setRealtimeState] = useState<RealtimeState>('connecting');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [updatingProductId, setUpdatingProductId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  // Close mobile sidebar drawer on Escape.
  useEffect(() => {
    if (!sidebarOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setSidebarOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  // Subscribe to realtime changes on orders, order_items, and products.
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
      .channel('admin-panel-realtime')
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
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'products' },
        (payload) => {
          const updated = payload.new as Product;
          setProducts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeState('live');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setRealtimeState('disconnected');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const rangeOrders = useMemo(() => {
    const selected = DATE_RANGES.find((r) => r.value === dateRange);
    if (!selected?.days) return orders;
    const cutoff = new Date(serverNowIso);
    cutoff.setDate(cutoff.getDate() - (selected.days - 1));
    cutoff.setHours(0, 0, 0, 0);
    return orders.filter((o) => new Date(o.created_at) >= cutoff);
  }, [orders, dateRange, serverNowIso]);

  const summary = useMemo(() => {
    const todayKey = getJakartaDateKey(serverNowIso);
    let pendingCount = 0;
    let todayRevenue = 0;
    let todayOrders = 0;
    let periodRevenue = 0;
    let periodUnits = 0;

    for (const order of rangeOrders) {
      if (order.status === 'baru' || order.status === 'diproses') {
        pendingCount += 1;
      }
      if (order.status !== 'dibatalkan') {
        periodRevenue += Number(order.total_amount);
        periodUnits += Number(order.total_items);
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
      periodRevenue,
      periodUnits,
    };
  }, [rangeOrders, serverNowIso]);

  const dailySalesData = useMemo(() => {
    const spanDays = dateRange === '7d' ? 7 : 14;
    const days: { key: string; label: string; revenue: number; count: number }[] = [];
    const now = new Date(serverNowIso);

    for (let i = spanDays - 1; i >= 0; i--) {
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

    for (const order of rangeOrders) {
      if (order.status === 'dibatalkan') continue;
      const key = getJakartaDateKey(order.created_at);
      const bucket = byKey.get(key);
      if (bucket) {
        bucket.revenue += Number(order.total_amount);
        bucket.count += 1;
      }
    }

    return days;
  }, [rangeOrders, dateRange, serverNowIso]);

  const topProducts = useMemo(() => {
    const totals = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const order of rangeOrders) {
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
  }, [rangeOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rangeOrders.filter((order) => {
      if (statusFilter !== 'semua' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.code.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.customer_phone.toLowerCase().includes(q)
      );
    });
  }, [rangeOrders, statusFilter, search]);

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

  async function handleProductStockDelta(product: Product, delta: number) {
    const nextStock = Math.max(0, product.stock + delta);
    if (nextStock === product.stock) return;
    setActionError(null);
    setUpdatingProductId(product.id);
    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase
        .from('products')
        .update({ stock: nextStock })
        .eq('id', product.id);

      if (error) {
        setActionError(`Gagal mengubah stok ${product.name}: ${error.message}`);
        return;
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p))
      );
    } catch {
      setActionError('Terjadi gangguan jaringan saat memperbarui stok.');
    } finally {
      setUpdatingProductId(null);
    }
  }

  async function handleToggleProductActive(product: Product) {
    setActionError(null);
    setUpdatingProductId(product.id);
    try {
      const supabase = createBrowserSupabase();
      const nextActive = !product.is_active;
      const { error } = await supabase
        .from('products')
        .update({ is_active: nextActive })
        .eq('id', product.id);

      if (error) {
        setActionError(`Gagal mengubah status ${product.name}: ${error.message}`);
        return;
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_active: nextActive } : p))
      );
    } catch {
      setActionError('Terjadi gangguan jaringan saat memperbarui produk.');
    } finally {
      setUpdatingProductId(null);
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
    link.download = `transaksi-kedai-seduh-${getJakartaDateKey(serverNowIso)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    router.push('/admin/login');
    router.refresh();
  }

  function navButtonClass(active: boolean) {
    return `flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${active
        ? 'bg-[#FAF2EA] text-[#9A4D18]'
        : 'text-[#635B55] hover:bg-[#F7F5F2] hover:text-[#1A1411]'
      }`;
  }

  function renderSidebarContent() {
    return (
      <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <Link href="/" className="text-base font-bold tracking-tight text-[#1E2433]">
              Kedai Seduh
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="min-h-[40px] rounded-lg px-2.5 text-xs font-medium text-[#606878] hover:bg-[#F5F6FA] lg:hidden"
            >
              Tutup
            </button>
          </div>

          <nav aria-label="Menu admin" className="space-y-6">
            <div>
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#606878]">
                OVERVIEW
              </p>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setSection('dashboard');
                    setSidebarOpen(false);
                  }}
                  aria-current={section === 'dashboard' ? 'page' : undefined}
                  className={navButtonClass(section === 'dashboard')}
                >
                  <span>Dashboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSection('orders');
                    setSidebarOpen(false);
                  }}
                  aria-current={section === 'orders' ? 'page' : undefined}
                  className={navButtonClass(section === 'orders')}
                >
                  <span>Orders</span>
                  {summary.pendingCount > 0 && (
                    <span className="ml-auto rounded-full bg-[#9A4D18] px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      {summary.pendingCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSection('products');
                    setSidebarOpen(false);
                  }}
                  aria-current={section === 'products' ? 'page' : undefined}
                  className={navButtonClass(section === 'products')}
                >
                  <span>Products</span>
                </button>
              </div>
            </div>

            <div className="border-t border-[#ECEEF4] pt-5">
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#606878]">
                FINANCE
              </p>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setSection('analytics');
                    setSidebarOpen(false);
                  }}
                  aria-current={section === 'analytics' ? 'page' : undefined}
                  className={navButtonClass(section === 'analytics')}
                >
                  <span>Analytics</span>
                </button>
              </div>
            </div>

            <div className="border-t border-[#ECEEF4] pt-5">
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#606878]">
                STORE
              </p>
              <div className="space-y-1">
                <Link
                  href="/"
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[#606878] transition-colors hover:bg-[#F5F6FA] hover:text-[#1E2433]"
                >
                  <span>Lihat Toko</span>
                </Link>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredOrders.length === 0}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[#606878] transition-colors hover:bg-[#F5F6FA] hover:text-[#1E2433] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>Ekspor CSV</span>
                </button>
              </div>
            </div>
          </nav>
        </div>

        {/* Bottom admin profile block matching the reference sidebar */}
        <div className="mt-6 border-t border-[#E8E2DC] pt-4">
          <div className="flex items-center gap-3 px-1">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FAF2EA] text-xs font-bold text-[#9A4D18]"
            >
              {getInitials(adminEmail)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#1A1411]">
                {adminEmail}
              </p>
              <p className="text-xs text-[#635B55]">Store Admin</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 min-h-[40px] w-full rounded-xl border border-[#E8E2DC] bg-[#F7F5F2] px-3 text-xs font-semibold text-[#1A1411] transition-colors hover:bg-[#ECE5DE]"
          >
            Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  const hasChartRevenue = dailySalesData.some((d) => d.revenue > 0);
  const maxProductQty = topProducts[0]?.qty ?? 1;
  const rtBadge = REALTIME_LABELS[realtimeState];

  function renderSummaryCards() {
    return (
      <section
        aria-label="Ringkasan penjualan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-[#ECEEF4] bg-white p-5">
          <p className="text-xs font-medium text-[#606878]">Pesanan Perlu Diproses</p>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums ${summary.pendingCount > 0 ? 'text-[#9A4D18]' : 'text-[#1A1411]'
              }`}
          >
            {summary.pendingCount}
          </p>
          <p className="mt-1 text-xs text-[#606878]">Status Baru atau Diproses</p>
        </div>

        <div className="rounded-2xl border border-[#ECEEF4] bg-white p-5">
          <p className="text-xs font-medium text-[#606878]">Pendapatan Hari Ini</p>
          <p className="mt-2 text-3xl font-bold text-[#1E2433] tabular-nums">
            {formatRupiah(summary.todayRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#606878] tabular-nums">
            {summary.todayOrders} transaksi hari ini (non-batal)
          </p>
        </div>

        <div className="rounded-2xl border border-[#ECEEF4] bg-white p-5">
          <p className="text-xs font-medium text-[#606878]">
            Total Pendapatan ({DATE_RANGES.find((r) => r.value === dateRange)?.label})
          </p>
          <p className="mt-2 text-3xl font-bold text-[#1E2433] tabular-nums">
            {formatRupiah(summary.periodRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#606878] tabular-nums">
            {summary.periodUnits} unit produk terjual
          </p>
        </div>
      </section>
    );
  }

  function renderAnalyticsSection() {
    return (
      <section
        aria-label="Grafik penjualan"
        className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]"
      >
        <div className="rounded-2xl border border-[#ECEEF4] bg-white p-6">
          <h2 className="text-base font-semibold text-[#1E2433]">
            Omzet Harian ({dateRange === '7d' ? '7 Hari Terakhir' : '14 Hari Terakhir'})
          </h2>
          <p className="mt-0.5 text-xs text-[#606878]">
            Menghitung pesanan aktif (tidak termasuk pesanan dibatalkan).
          </p>

          {!hasChartRevenue ? (
            <div className="mt-5 flex h-56 items-center justify-center rounded-xl border border-dashed border-[#D8DCE6] bg-[#F5F6FA] p-4 text-center text-sm text-[#606878]">
              Belum ada transaksi pada rentang waktu ini. Grafik terisi otomatis saat pesanan masuk.
            </div>
          ) : (
            <div className="mt-5 h-60 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dailySalesData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#ECEEF4"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#606878', fontSize: 12 }}
                      axisLine={{ stroke: '#ECEEF4' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#606878', fontSize: 12 }}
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
                        borderRadius: '12px',
                        border: '1px solid #ECEEF4',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="revenue" fill="#9A4D18" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#ECEEF4] bg-white p-6">
          <h2 className="text-base font-semibold text-[#1E2433]">
            Produk Paling Banyak Dipesan
          </h2>
          <p className="mt-0.5 text-xs text-[#606878]">
            5 produk teratas berdasarkan unit terjual.
          </p>

          {topProducts.length === 0 ? (
            <div className="mt-5 flex h-56 items-center justify-center rounded-xl border border-dashed border-[#D8DCE6] bg-[#F5F6FA] p-4 text-center text-sm text-[#606878]">
              Belum ada produk terjual pada rentang ini.
            </div>
          ) : (
            <ul className="mt-5 space-y-4">
              {topProducts.map((item) => {
                const pct = Math.max(8, Math.round((item.qty / maxProductQty) * 100));
                return (
                  <li key={item.name}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-[#1E2433]">{item.name}</span>
                      <span className="shrink-0 text-xs font-semibold text-[#606878] tabular-nums">
                        {item.qty} unit
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#FAF2EA]">
                      <div
                        className="h-full rounded-full bg-[#9A4D18]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#606878] tabular-nums">
                      {formatRupiah(item.revenue)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    );
  }

  function renderOrdersTable() {
    return (
      <section
        aria-label="Daftar transaksi"
        className="rounded-2xl border border-[#ECEEF4] bg-white p-6"
      >
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#1E2433]">
              Daftar Transaksi Real-time
            </h2>
            <p className="text-xs text-[#606878] tabular-nums">
              Menampilkan {filteredOrders.length} dari {rangeOrders.length} pesanan
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div
              role="group"
              aria-label="Filter status pesanan"
              className="flex flex-wrap gap-1.5"
            >
              {STATUS_FILTERS.map((f) => {
                const active = statusFilter === f.value;
                return (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setStatusFilter(f.value)}
                    aria-pressed={active}
                    className={`min-h-[40px] rounded-full px-3.5 text-xs font-semibold transition-colors ${active
                        ? 'bg-[#9A4D18] text-white'
                        : 'bg-[#F7F5F2] text-[#635B55] hover:bg-[#ECE5DE] hover:text-[#1A1411]'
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
              ref={searchInputRef}
              id="admin-order-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode / nama..."
              className="min-h-[40px] rounded-xl border border-[#E2E5EE] bg-white px-3.5 text-sm text-[#1E2433] placeholder:text-[#606878] sm:w-52"
            />
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D8DCE6] bg-[#F5F6FA] p-8 text-center">
            <p className="text-sm font-semibold text-[#1E2433]">
              {rangeOrders.length === 0
                ? 'Belum ada pesanan masuk pada periode ini.'
                : 'Tidak ada pesanan yang cocok dengan filter saat ini.'}
            </p>
            <p className="mt-1 text-xs text-[#606878]">
              Pesanan baru dari halaman toko akan langsung tampil otomatis di sini.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#ECEEF4] text-xs font-semibold text-[#606878]">
                    <th className="py-3 pr-4">Kode & Waktu</th>
                    <th className="py-3 pr-4">Pemesan</th>
                    <th className="py-3 pr-4">Produk Dipesan</th>
                    <th className="py-3 pr-4 text-right">Total</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEF4]">
                  {filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      className={
                        highlightedId === order.id ? 'animate-order-highlight' : ''
                      }
                    >
                      <td className="py-3.5 pr-4 align-top">
                        <Link
                          href={`/pesanan/${encodeURIComponent(order.code)}`}
                          className="font-semibold text-[#1A1411] underline-offset-2 hover:text-[#9A4D18] hover:underline tabular-nums"
                        >
                          {order.code}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#606878]">
                          {formatDateTime(order.created_at)}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 align-top">
                        <p className="font-semibold text-[#1E2433]">
                          {order.customer_name}
                        </p>
                        <p className="text-xs text-[#606878] tabular-nums">
                          {order.customer_phone}
                        </p>
                        <p className="mt-0.5 max-w-xs text-xs text-[#606878]">
                          {order.shipping_address}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 align-top">
                        <ul className="space-y-0.5 text-xs text-[#1E2433]">
                          {(order.order_items ?? []).map((item, idx) => (
                            <li key={`${order.id}-${idx}`} className="tabular-nums">
                              {item.quantity}x {item.product_name}
                            </li>
                          ))}
                        </ul>
                        {order.note && (
                          <p className="mt-1 text-xs text-[#606878]">
                            Catatan: {order.note}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-right align-top font-semibold text-[#1E2433] tabular-nums">
                        {formatRupiah(order.total_amount)}
                      </td>
                      <td className="py-3.5 pr-4 align-top">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_STYLES[order.status]}`}
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </td>
                      <td className="py-3.5 text-right align-top">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {order.status === 'baru' && (
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() => handleStatusChange(order.id, 'diproses')}
                              className="min-h-[40px] rounded-full bg-[#9A4D18] px-3.5 text-xs font-semibold text-white hover:bg-[#7F3E12] disabled:opacity-50"
                            >
                              Proses
                            </button>
                          )}
                          {order.status === 'diproses' && (
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() => handleStatusChange(order.id, 'selesai')}
                              className="min-h-[40px] rounded-full bg-[#1E2433] px-3.5 text-xs font-semibold text-white hover:bg-[#313A4F] disabled:opacity-50"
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
                                  onClick={() =>
                                    handleStatusChange(order.id, 'dibatalkan')
                                  }
                                  className="min-h-[40px] rounded-full bg-[#C93644] px-3 text-xs font-semibold text-white hover:bg-[#B42F3C] disabled:opacity-50"
                                >
                                  Ya, Batalkan
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingId === order.id}
                                  onClick={() => setConfirmCancelId(null)}
                                  className="min-h-[40px] rounded-full border border-[#E2E5EE] bg-white px-3 text-xs font-medium text-[#1E2433] hover:bg-[#F5F6FA]"
                                >
                                  Tidak
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() => setConfirmCancelId(order.id)}
                                className="min-h-[40px] rounded-full border border-[#F3C6CB] bg-white px-3 text-xs font-semibold text-[#C93644] hover:bg-[#FDF2F2] disabled:opacity-50"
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

            <ul className="space-y-3 md:hidden">
              {filteredOrders.map((order) => (
                <li
                  key={order.id}
                  className={`rounded-2xl border border-[#ECEEF4] bg-white p-4 ${highlightedId === order.id ? 'animate-order-highlight' : ''
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/pesanan/${encodeURIComponent(order.code)}`}
                        className="text-sm font-bold text-[#1A1411] hover:text-[#9A4D18] tabular-nums"
                      >
                        {order.code}
                      </Link>
                      <p className="text-xs text-[#606878]">
                        {formatDateTime(order.created_at)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_STYLES[order.status]}`}
                    >
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </div>

                  <div className="mt-3 text-xs text-[#1E2433]">
                    <p className="font-semibold">{order.customer_name}</p>
                    <p className="text-[#606878] tabular-nums">{order.customer_phone}</p>
                    <p className="mt-0.5 text-[#606878]">{order.shipping_address}</p>
                  </div>

                  <ul className="mt-3 space-y-0.5 border-t border-[#ECEEF4] pt-2 text-xs text-[#1E2433]">
                    {(order.order_items ?? []).map((item, idx) => (
                      <li key={`${order.id}-m-${idx}`} className="tabular-nums">
                        {item.quantity}x {item.product_name}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEEF4] pt-3">
                    <span className="text-base font-bold text-[#1E2433] tabular-nums">
                      {formatRupiah(order.total_amount)}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {order.status === 'baru' && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => handleStatusChange(order.id, 'diproses')}
                          className="min-h-[44px] rounded-full bg-[#9A4D18] px-4 text-xs font-semibold text-white"
                        >
                          Proses
                        </button>
                      )}
                      {order.status === 'diproses' && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => handleStatusChange(order.id, 'selesai')}
                          className="min-h-[44px] rounded-full bg-[#1E2433] px-4 text-xs font-semibold text-white"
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
                              onClick={() =>
                                handleStatusChange(order.id, 'dibatalkan')
                              }
                              className="min-h-[44px] rounded-full bg-[#C93644] px-3.5 text-xs font-semibold text-white"
                            >
                              Ya, Batalkan
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-[44px] rounded-full border border-[#E2E5EE] bg-white px-3 text-xs font-medium text-[#1E2433]"
                            >
                              Tidak
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => setConfirmCancelId(order.id)}
                            className="min-h-[44px] rounded-full border border-[#F3C6CB] bg-white px-3.5 text-xs font-semibold text-[#C93644]"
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
    );
  }

  function renderProductsSection() {
    return (
      <section
        aria-label="Kelola stok produk"
        className="rounded-2xl border border-[#ECEEF4] bg-white p-6"
      >
        <div className="mb-5">
          <h2 className="text-base font-semibold text-[#1E2433]">
            Kelola Stok & Status Produk
          </h2>
          <p className="text-xs text-[#606878]">
            Perubahan stok langsung tersinkron ke katalog pembeli secara real-time.
          </p>
        </div>

        <div className="divide-y divide-[#ECEEF4]">
          {products.map((product) => (
            <div
              key={product.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[#1E2433]">{product.name}</p>
                  <span className="rounded-full bg-[#F5F6FA] px-2.5 py-0.5 text-[11px] font-medium text-[#606878]">
                    {CATEGORY_LABELS[product.category]}
                  </span>
                  {!product.is_active && (
                    <span className="rounded-full bg-[#ECEEF4] px-2.5 py-0.5 text-[11px] font-semibold text-[#606878]">
                      Nonaktif
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#606878] tabular-nums">
                  {formatRupiah(product.price)} · {product.weight_label ?? '-'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={updatingProductId === product.id || product.stock === 0}
                  onClick={() => handleProductStockDelta(product, -1)}
                  aria-label={`Kurangi stok ${product.name}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E5EE] bg-white text-sm font-bold text-[#1E2433] hover:bg-[#F5F6FA] disabled:opacity-50"
                >
                  -
                </button>
                <span className="min-w-[4.5rem] text-center text-sm font-semibold text-[#1E2433] tabular-nums">
                  Stok: {product.stock}
                </span>
                <button
                  type="button"
                  disabled={updatingProductId === product.id}
                  onClick={() => handleProductStockDelta(product, 1)}
                  aria-label={`Tambah stok ${product.name}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E5EE] bg-white text-sm font-bold text-[#1E2433] hover:bg-[#F5F6FA] disabled:opacity-50"
                >
                  +
                </button>
                <button
                  type="button"
                  disabled={updatingProductId === product.id}
                  onClick={() => handleToggleProductActive(product)}
                  className={`min-h-[44px] rounded-full px-4 text-xs font-semibold transition-colors disabled:opacity-50 ${product.is_active
                      ? 'border border-[#E2E5EE] bg-white text-[#1E2433] hover:bg-[#F5F6FA]'
                      : 'bg-[#9A4D18] text-white hover:bg-[#7F3E12]'
                    }`}
                >
                  {product.is_active ? 'Sembunyikan' : 'Aktifkan'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F7F5F2] text-[#1A1411]">
      {/* Persistent desktop left sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[#E8E2DC] bg-white lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto">
        {renderSidebarContent()}
      </aside>

      {/* Mobile drawer sidebar */}
      {sidebarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi admin"
          className="fixed inset-0 z-50 flex bg-[#1E2433]/40 lg:hidden"
        >
          <div className="h-full w-64 max-w-[85vw] overflow-y-auto bg-white shadow-xl">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setSidebarOpen(false)}
            className="flex-1"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky topbar harmonized with the warm espresso-amber landing theme */}
        <header className="sticky top-0 z-30 border-b border-[#E8E2DC] bg-white/95 backdrop-blur-md">
          <div className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center justify-between gap-2 sm:justify-start sm:gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#E8E2DC] bg-[#F7F5F2] px-3 text-xs font-semibold text-[#1A1411] lg:hidden"
                >
                  Menu
                </button>
                <h1 className="text-base font-semibold text-[#1A1411] sm:text-lg">
                  {SECTION_TITLES[section]}
                </h1>
              </div>
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F5F2] px-2.5 py-1 text-xs font-medium text-[#1A1411]"
                title="Status koneksi Supabase Realtime"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${rtBadge.dotClass}`}
                />
                {rtBadge.label}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              {/* Segmented period switcher (7d | 30d | 90d | Semua) */}
              <div
                role="group"
                aria-label="Rentang waktu"
                className="inline-flex items-center rounded-full bg-[#F7F5F2] p-1"
              >
                {DATE_RANGES.map((r) => {
                  const active = dateRange === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setDateRange(r.value)}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors sm:px-3.5 ${
                        active
                          ? 'bg-[#9A4D18] text-white'
                          : 'text-[#635B55] hover:text-[#1A1411]'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (section !== 'dashboard' && section !== 'orders') {
                      setSection('orders');
                    }
                    setTimeout(() => searchInputRef.current?.focus(), 50);
                  }}
                  aria-label="Cari pesanan"
                  className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#F7F5F2] px-3.5 text-xs font-semibold text-[#1A1411] hover:bg-[#ECE5DE]"
                >
                  Cari
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredOrders.length === 0}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#1A1411] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3B2A20] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Ekspor CSV
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
          {actionError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#F3C6CB] bg-[#FDF2F2] px-4 py-3 text-sm font-medium text-[#9E222F]"
            >
              {actionError}
            </div>
          )}

          {section === 'dashboard' && (
            <>
              {renderSummaryCards()}
              {renderAnalyticsSection()}
              {renderOrdersTable()}
            </>
          )}

          {section === 'orders' && renderOrdersTable()}
          {section === 'products' && renderProductsSection()}
          {section === 'analytics' && (
            <>
              {renderSummaryCards()}
              {renderAnalyticsSection()}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
