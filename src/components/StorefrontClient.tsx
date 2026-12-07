'use client';

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Reveal } from './Reveal';
import { StoreHeader } from './StoreHeader';
import {
  getCartSnapshot,
  getServerCartSnapshot,
  saveCartQuantities,
  subscribeCart,
} from '@/lib/cart-storage';
import { CATEGORY_LABELS, formatRupiah } from '@/lib/format';
import { getProductImage } from '@/lib/product-images';
import { createBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase/client';
import type { Product, ProductCategory } from '@/lib/types';

interface StorefrontClientProps {
  initialProducts: Product[];
  configError: string | null;
  mode?: 'landing' | 'catalog';
}

type CategoryFilter = 'semua' | ProductCategory;

interface CheckoutFields {
  name: string;
  phone: string;
  address: string;
  note: string;
}

interface FieldErrors {
  name?: string;
  phone?: string;
  address?: string;
  note?: string;
  cart?: string;
}

function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/[^0-9]/g, '');
  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

const RPC_ERROR_MESSAGES: Record<string, string> = {
  NAMA_TIDAK_VALID: 'Nama pemesan harus 2 hingga 80 karakter.',
  HP_TIDAK_VALID: 'Nomor HP atau WhatsApp harus 9 hingga 15 digit.',
  ALAMAT_TIDAK_VALID: 'Alamat pengiriman harus 10 hingga 300 karakter.',
  CATATAN_TERLALU_PANJANG: 'Catatan maksimal 300 karakter.',
  KERANJANG_KOSONG: 'Pilih minimal satu produk sebelum mengirim pesanan.',
  JUMLAH_TIDAK_VALID: 'Jumlah tiap produk harus antara 1 hingga 99.',
};

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'biji_kopi', label: 'Biji Kopi' },
  { value: 'drip_bag', label: 'Drip Bag' },
  { value: 'alat_seduh', label: 'Alat Seduh' },
];

export function StorefrontClient({
  initialProducts,
  configError,
  mode = 'landing',
}: StorefrontClientProps) {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [category, setCategory] = useState<CategoryFilter>('semua');
  const [query, setQuery] = useState('');
  const quantities = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getServerCartSnapshot
  );

  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [scrolled, setScrolled] = useState(false);

  const [fields, setFields] = useState<CheckoutFields>({
    name: '',
    phone: '',
    address: '',
    note: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync live catalog stock updates from Supabase Realtime.
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createBrowserSupabase();

    const channel = supabase
      .channel(`storefront-products-${mode}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Product;
            setProducts((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
          } else if (payload.eventType === 'INSERT') {
            const inserted = payload.new as Product;
            if (inserted.is_active) {
              setProducts((prev) => [...prev, inserted]);
            }
          } else if (payload.eventType === 'DELETE') {
            const removed = payload.old as { id?: string };
            if (removed.id) {
              setProducts((prev) => prev.filter((item) => item.id !== removed.id));
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== 'landing') return;
    function onScroll() {
      setScrolled(window.scrollY > 40);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [mode]);

  useEffect(() => {
    if (!checkoutModalOpen && !lookupOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setCheckoutModalOpen(false);
        setLookupOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkoutModalOpen, lookupOpen]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active),
    [products]
  );

  const totalCatalogStock = useMemo(
    () => activeProducts.reduce((sum, p) => sum + p.stock, 0),
    [activeProducts]
  );

  const uniqueCategories = useMemo(
    () => new Set(activeProducts.map((p) => p.category)).size,
    [activeProducts]
  );

  const displayedProducts = useMemo(() => {
    if (mode === 'landing') {
      return activeProducts.slice(0, 4);
    }
    const q = query.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (category !== 'semua' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.origin ?? '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, mode, category, query]);

  const cartLines = useMemo(() => {
    return activeProducts
      .filter((p) => (quantities[p.id] ?? 0) > 0)
      .map((p) => ({
        product: p,
        quantity: quantities[p.id],
        subtotal: p.price * quantities[p.id],
      }));
  }, [activeProducts, quantities]);

  const totalItems = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.quantity, 0),
    [cartLines]
  );

  const totalAmount = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.subtotal, 0),
    [cartLines]
  );

  function setItemQty(product: Product, nextQty: number) {
    const clamped = Math.max(0, Math.min(nextQty, product.stock, 99));
    const copy = { ...quantities };
    if (clamped === 0) {
      delete copy[product.id];
    } else {
      copy[product.id] = clamped;
    }
    saveCartQuantities(copy);
    setFieldErrors((prev) => ({ ...prev, cart: undefined }));
    setSubmitError(null);
  }

  function validateCheckout(): boolean {
    const next: FieldErrors = {};
    if (cartLines.length === 0) {
      next.cart = 'Pilih minimal satu produk sebelum mengirim pesanan.';
    }
    const cleanName = fields.name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      next.name = 'Nama pemesan minimal 2 karakter.';
    }
    const digits = normalizePhone(fields.phone);
    if (!/^\+?[0-9]{9,15}$/.test(digits)) {
      next.phone = 'Masukkan nomor HP atau WhatsApp yang valid (9-15 digit).';
    }
    const cleanAddress = fields.address.trim();
    if (cleanAddress.length < 10) {
      next.address =
        'Alamat pengiriman minimal 10 karakter agar kurir mudah menemukan lokasi.';
    } else if (cleanAddress.length > 300) {
      next.address = 'Alamat pengiriman maksimal 300 karakter.';
    }
    if (fields.note.trim().length > 300) {
      next.note = 'Catatan maksimal 300 karakter.';
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function refreshProducts() {
    if (!isSupabaseConfigured()) return;
    const supabase = createBrowserSupabase();
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('category')
      .order('name');
    if (data) {
      setProducts(data as Product[]);
    }
  }

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    if (!validateCheckout()) return;

    if (!isSupabaseConfigured()) {
      setSubmitError('Koneksi Supabase belum dikonfigurasi pada environment aplikasi.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabase();
      const payload = cartLines.map((line) => ({
        product_id: line.product.id,
        quantity: line.quantity,
      }));

      const { data: orderCode, error } = await supabase.rpc('place_order', {
        p_customer_name: fields.name.trim(),
        p_customer_phone: normalizePhone(fields.phone),
        p_shipping_address: fields.address.trim(),
        p_note: fields.note.trim() || null,
        p_items: payload,
      });

      if (error) {
        if (error.message.includes('STOK_KURANG')) {
          setSubmitError(
            'Stok salah satu produk baru saja berkurang. Katalog telah diperbarui, silakan periksa jumlah pesanan Anda.'
          );
          await refreshProducts();
        } else if (error.message.includes('PRODUK_TIDAK_TERSEDIA')) {
          setSubmitError('Salah satu produk tidak lagi tersedia. Silakan perbarui keranjang Anda.');
          await refreshProducts();
        } else {
          const matchedKey = Object.keys(RPC_ERROR_MESSAGES).find((key) =>
            error.message.includes(key)
          );
          setSubmitError(
            matchedKey
              ? RPC_ERROR_MESSAGES[matchedKey]
              : `Gagal mengirim pesanan: ${error.message}`
          );
        }
        return;
      }

      saveCartQuantities({});
      setCheckoutModalOpen(false);
      router.push(`/pesanan/${encodeURIComponent(orderCode as string)}`);
    } catch {
      setSubmitError('Terjadi gangguan jaringan saat mengirim pesanan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleLookupSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = lookupCode.trim().toUpperCase();
    if (!cleaned) {
      setLookupError('Masukkan kode pesanan terlebih dahulu.');
      return;
    }
    setLookupError('');
    setLookupOpen(false);
    router.push(`/pesanan/${encodeURIComponent(cleaned)}`);
  }

  function renderProductGrid() {
    if (displayedProducts.length === 0) {
      return (
        <div className="rounded-[24px] border border-[#E8E2DC] bg-[#F7F5F2] p-10 text-center">
          <p className="text-base font-medium text-[#1A1411]">
            {activeProducts.length === 0
              ? 'Belum ada produk aktif di katalog.'
              : 'Tidak ada produk yang cocok dengan pencarian Anda.'}
          </p>
          {mode === 'catalog' && activeProducts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCategory('semua');
                setQuery('');
              }}
              className="mt-4 min-h-[44px] rounded-full bg-[#1A1411] px-5 text-xs font-medium text-white hover:bg-[#3B2A20]"
            >
              Tampilkan Semua
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {displayedProducts.map((product, index) => {
          const qty = quantities[product.id] ?? 0;
          const outOfStock = product.stock === 0;
          const isFeaturedCard = qty > 0 || (totalItems === 0 && index === 1);

          return (
            <article
              key={product.id}
              className={`flex flex-col justify-between overflow-hidden rounded-[22px] border p-4 transition-colors ${
                isFeaturedCard
                  ? 'border-[#5E493A] bg-gradient-to-b from-[#BFB09E] via-[#8A7360] to-[#4E3C2F] text-white'
                  : 'border-[#E8E2DC] bg-[#F7F5F2] text-[#1A1411]'
              }`}
            >
              <div>
                <div className="relative mb-4 overflow-hidden rounded-[16px] bg-white/80 aspect-[4/3]">
                  <img
                    src={getProductImage(product.slug, product.category)}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold leading-snug">{product.name}</h3>
                  <span
                    className={`shrink-0 text-[10px] font-medium uppercase ${
                      isFeaturedCard ? 'text-white/85' : 'text-[#635B55]'
                    }`}
                  >
                    {CATEGORY_LABELS[product.category]}
                  </span>
                </div>

                <p
                  className={`mt-1 line-clamp-2 text-xs ${
                    isFeaturedCard ? 'text-white/85' : 'text-[#635B55]'
                  }`}
                >
                  {product.description}
                </p>
              </div>

              <div className="mt-5 flex items-end justify-between gap-2 pt-2">
                <div>
                  <p className="text-sm font-semibold tabular-nums">
                    {formatRupiah(product.price)}
                  </p>
                  <p
                    className={`text-[11px] tabular-nums ${
                      isFeaturedCard ? 'text-white/85' : 'text-[#635B55]'
                    }`}
                  >
                    {outOfStock ? 'Stok habis' : `Stok ${product.stock}`}
                  </p>
                </div>

                {qty === 0 ? (
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => setItemQty(product, 1)}
                    className={`min-h-[44px] rounded-full px-4 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      isFeaturedCard
                        ? 'bg-white text-[#1A1411] hover:bg-[#F7F5F2]'
                        : 'bg-[#1A1411] text-white hover:bg-[#3B2A20]'
                    }`}
                  >
                    {outOfStock ? 'Habis' : '+ Tambah'}
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setItemQty(product, qty - 1)}
                      aria-label={`Kurangi ${product.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-full bg-white text-sm font-bold text-[#1A1411] hover:bg-[#F7F5F2]"
                    >
                      -
                    </button>
                    <span
                      aria-live="polite"
                      className="min-w-[1.5rem] text-center text-sm font-semibold text-white tabular-nums"
                    >
                      {qty}
                    </span>
                    <button
                      type="button"
                      disabled={qty >= product.stock}
                      onClick={() => setItemQty(product, qty + 1)}
                      aria-label={`Tambah ${product.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-full bg-white text-sm font-bold text-[#1A1411] hover:bg-[#F7F5F2] disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  function renderCheckoutForm(idPrefix: string, isModal: boolean) {
    return (
      <div className="rounded-[24px] border border-[#E8E2DC] bg-white p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 border-b border-[#E8E2DC] pb-4">
          <div>
            <h2 className="text-xl font-medium tracking-tight text-[#1A1411]">
              <span className="font-script-initial text-3xl">R</span>ingkasan Pesanan
            </h2>
            <p className="mt-0.5 text-xs text-[#635B55]">
              {totalItems === 0
                ? 'Pilih produk di koleksi untuk mulai memesan tanpa login'
                : `${totalItems} item siap dipesan`}
            </p>
          </div>
          {isModal && (
            <button
              type="button"
              onClick={() => setCheckoutModalOpen(false)}
              className="min-h-[44px] rounded-full border border-[#CFC6BD] px-4 text-xs font-medium text-[#1A1411] hover:bg-[#F7F5F2]"
            >
              Tutup
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div>
            {cartLines.length === 0 ? (
              <div className="rounded-[18px] bg-[#F7F5F2] p-6 text-sm text-[#635B55]">
                Belum ada produk di keranjang. Klik tombol <strong>+ Tambah</strong> pada kartu produk untuk memilih satu atau beberapa item sekaligus.
              </div>
            ) : (
              <ul className="divide-y divide-[#E8E2DC]">
                {cartLines.map(({ product, quantity, subtotal }) => (
                  <li key={product.id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={getProductImage(product.slug, product.category)}
                        alt={product.name}
                        className="h-12 w-12 shrink-0 rounded-xl bg-[#F7F5F2] object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1A1411]">
                          {product.name}
                        </p>
                        <p className="text-xs text-[#635B55] tabular-nums">
                          {quantity} x {formatRupiah(product.price)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#1A1411] tabular-nums">
                        {formatRupiah(subtotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setItemQty(product, 0)}
                        aria-label={`Hapus ${product.name}`}
                        className="min-h-[44px] min-w-[44px] rounded-full text-xs text-[#635B55] hover:bg-[#F7F5F2] hover:text-[#9A4D18]"
                      >
                        Hapus
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-baseline justify-between border-t border-[#E8E2DC] pt-4">
              <span className="text-sm text-[#635B55]">Total Pembayaran</span>
              <span className="text-2xl font-semibold text-[#1A1411] tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </div>

            {fieldErrors.cart && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-[#FDF2F2] px-3.5 py-2.5 text-sm font-medium text-[#9E222F]"
              >
                {fieldErrors.cart}
              </p>
            )}
          </div>

          <form onSubmit={handleCheckout} noValidate className="space-y-4">
            <div>
              <label
                htmlFor={`${idPrefix}-name`}
                className="mb-1 block text-xs font-medium text-[#1A1411]"
              >
                Nama Pemesan
              </label>
              <input
                id={`${idPrefix}-name`}
                type="text"
                autoComplete="name"
                maxLength={80}
                value={fields.name}
                onChange={(e) => {
                  setFields((f) => ({ ...f, name: e.target.value }));
                  setFieldErrors((err) => ({ ...err, name: undefined }));
                }}
                placeholder="Nama lengkap Anda"
                aria-invalid={Boolean(fieldErrors.name)}
                className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-[#9E222F]">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-phone`}
                className="mb-1 block text-xs font-medium text-[#1A1411]"
              >
                Nomor WhatsApp / HP
              </label>
              <input
                id={`${idPrefix}-phone`}
                type="tel"
                autoComplete="tel"
                value={fields.phone}
                onChange={(e) => {
                  setFields((f) => ({ ...f, phone: e.target.value }));
                  setFieldErrors((err) => ({ ...err, phone: undefined }));
                }}
                placeholder="081234567890"
                aria-invalid={Boolean(fieldErrors.phone)}
                className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs font-medium text-[#9E222F]">{fieldErrors.phone}</p>
              )}
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-address`}
                className="mb-1 block text-xs font-medium text-[#1A1411]"
              >
                Alamat Pengiriman
              </label>
              <textarea
                id={`${idPrefix}-address`}
                rows={2}
                autoComplete="street-address"
                maxLength={300}
                value={fields.address}
                onChange={(e) => {
                  setFields((f) => ({ ...f, address: e.target.value }));
                  setFieldErrors((err) => ({ ...err, address: undefined }));
                }}
                placeholder="Jalan, nomor rumah, kecamatan, kota"
                aria-invalid={Boolean(fieldErrors.address)}
                className="w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 py-2.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
              />
              {fieldErrors.address && (
                <p className="mt-1 text-xs font-medium text-[#9E222F]">
                  {fieldErrors.address}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-note`}
                className="mb-1 block text-xs font-medium text-[#1A1411]"
              >
                Catatan <span className="font-normal text-[#635B55]">(opsional)</span>
              </label>
              <input
                id={`${idPrefix}-note`}
                type="text"
                maxLength={300}
                value={fields.note}
                onChange={(e) => {
                  setFields((f) => ({ ...f, note: e.target.value }));
                  setFieldErrors((err) => ({ ...err, note: undefined }));
                }}
                placeholder="Misal: giling medium untuk V60"
                aria-invalid={Boolean(fieldErrors.note)}
                className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
              />
              {fieldErrors.note && (
                <p className="mt-1 text-xs font-medium text-[#9E222F]">{fieldErrors.note}</p>
              )}
            </div>

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-[#E7B6BC] bg-[#FDF2F2] px-3.5 py-2.5 text-sm text-[#9E222F]"
              >
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[48px] w-full items-center justify-between rounded-full bg-[#1A1411] py-1.5 pr-1.5 pl-6 text-sm font-medium text-white transition-colors hover:bg-[#3B2A20] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{submitting ? 'Mengirim pesanan...' : 'Kirim Pesanan Sekarang'}</span>
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1A1411]"
              >
                →
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#1A1411]">
      {mode === 'catalog' ? (
        <>
          <StoreHeader activePath="/katalog" />

          <main className="mx-auto max-w-6xl px-4 pt-10 pb-32 sm:px-8 sm:pt-14">
            {configError && (
              <div
                role="alert"
                className="mb-6 rounded-2xl border border-[#E7B6BC] bg-[#FDF2F2] p-4 text-sm text-[#9E222F]"
              >
                <p className="font-semibold">Koneksi database belum aktif</p>
                <p className="mt-1">{configError}</p>
              </div>
            )}

            <div className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <h1 className="text-3xl font-light tracking-tight text-[#1A1411] sm:text-5xl">
                  <span className="font-script-initial pr-1 text-5xl sm:text-6xl">K</span>
                  atalog Lengkap
                </h1>
                <p className="mt-2 max-w-lg text-sm text-[#635B55]">
                  Semua varian biji kopi nusantara, drip bag praktis, dan alat seduh manual. Pilih beberapa produk sekaligus lalu kirim pesanan tanpa akun.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {CATEGORY_OPTIONS.map((opt) => {
                  const active = category === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCategory(opt.value)}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-full border px-4 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#1A1411] bg-[#1A1411] text-white'
                          : 'border-[#CFC6BD] bg-white text-[#1A1411] hover:bg-[#F7F5F2]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}

                <label htmlFor="catalog-search" className="sr-only">
                  Cari produk
                </label>
                <input
                  id="catalog-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari kopi atau alat..."
                  className="min-h-[40px] w-full rounded-full border border-[#CFC6BD] bg-white px-4 text-xs text-[#1A1411] placeholder:text-[#635B55] sm:w-52"
                />
              </div>
            </div>

            {renderProductGrid()}

            <section
              id="checkout"
              aria-label="Formulir pemesanan tanpa login"
              className="mt-14 scroll-mt-24"
            >
              <Reveal>{renderCheckoutForm('catalog', false)}</Reveal>
            </section>
          </main>
        </>
      ) : (
        <>
          {/* Persistent fixed headbar on landing page */}
          <header
            className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
              scrolled
                ? 'border-b border-[#E8E2DC] bg-white/95 text-[#1A1411] shadow-[0_4px_20px_rgba(26,20,17,0.06)] backdrop-blur-md'
                : 'border-b border-transparent bg-transparent text-white'
            }`}
          >
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center gap-2 text-base font-medium tracking-tight"
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-2.5 w-2.5 rounded-full transition-colors ${
                    scrolled ? 'bg-[#9A4D18]' : 'bg-white'
                  }`}
                />
                <span>Kedai Seduh</span>
              </Link>

              <nav
                aria-label="Navigasi utama"
                className={`flex flex-wrap items-center gap-1 rounded-full border px-2 py-1 transition-colors ${
                  scrolled
                    ? 'border-[#E8E2DC] bg-[#F7F5F2]'
                    : 'border-white/25 bg-black/20 backdrop-blur-sm'
                }`}
              >
                <Link
                  href="/katalog"
                  className={`inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium transition-colors sm:text-sm ${
                    scrolled
                      ? 'text-[#1A1411] hover:bg-white'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Katalog
                </Link>
                <Link
                  href="/tentang"
                  className={`inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium transition-colors sm:text-sm ${
                    scrolled
                      ? 'text-[#1A1411] hover:bg-white'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Tentang
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setLookupOpen(true);
                    setLookupError('');
                  }}
                  className={`inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium transition-colors sm:text-sm ${
                    scrolled
                      ? 'text-[#1A1411] hover:bg-white'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Cek Pesanan
                </button>
                <Link
                  href="/admin"
                  className={`inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium transition-colors sm:text-sm ${
                    scrolled
                      ? 'text-[#1A1411] hover:bg-white'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Admin
                </Link>
              </nav>

              <a
                href={totalItems > 0 ? '#checkout' : '#koleksi'}
                className={`inline-flex min-h-[44px] items-center gap-3 rounded-full py-1 pr-1.5 pl-4 text-xs font-semibold transition-colors sm:text-sm ${
                  scrolled
                    ? 'bg-[#1A1411] text-white hover:bg-[#3B2A20]'
                    : 'bg-white text-[#1A1411] hover:bg-[#F7F5F2]'
                }`}
              >
                <span>
                  {totalItems > 0 ? `Keranjang (${totalItems})` : 'Pesan Sekarang'}
                </span>
                <span
                  aria-hidden="true"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${
                    scrolled ? 'bg-white text-[#1A1411]' : 'bg-[#1A1411] text-white'
                  }`}
                >
                  →
                </span>
              </a>
            </div>
          </header>

          {/* SECTION 1: Full-bleed warm amber-espresso editorial hero */}
          <section className="relative overflow-hidden bg-[#22160F] text-white">
            <img
              src="/images/hero-coffee.jpg"
              alt="Seduh kopi pour-over manual dengan teko leher angsa"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#E58A36]/75 via-[#7A3F18]/45 to-[#160F0B]/95"
            />

            <div className="relative z-10 mx-auto flex min-h-[580px] max-w-6xl flex-col justify-end px-4 pt-28 pb-10 sm:min-h-[680px] sm:px-8 sm:pt-32 sm:pb-14">
              <div className="flex flex-col gap-10">
                <div
                  className="hero-rise flex flex-col gap-2.5 sm:max-w-[230px]"
                  style={{ animationDelay: '90ms' }}
                >
                  <div className="rounded-xl border border-white/25 bg-[#1A1411]/45 px-4 py-2.5 backdrop-blur-sm">
                    <p className="text-sm font-semibold text-white tabular-nums">
                      {activeProducts.length} Varian
                    </p>
                    <p className="text-[11px] text-white/85">Kopi & alat seduh aktif</p>
                  </div>
                  <div className="rounded-xl border border-white/25 bg-[#1A1411]/45 px-4 py-2.5 backdrop-blur-sm">
                    <p className="text-sm font-semibold text-white tabular-nums">
                      {totalCatalogStock} Unit
                    </p>
                    <p className="text-[11px] text-white/85">Stok siap kirim saat ini</p>
                  </div>
                  <div className="rounded-xl border border-white/25 bg-[#1A1411]/45 px-4 py-2.5 backdrop-blur-sm">
                    <p className="text-sm font-semibold text-white">Tanpa Login</p>
                    <p className="text-[11px] text-white/85">Pesan langsung & cek struk</p>
                  </div>
                </div>

                <h1
                  className="hero-rise text-4xl font-light tracking-tight text-white sm:text-6xl lg:text-[5.5rem] lg:leading-[0.95]"
                  style={{ animationDelay: '200ms' }}
                >
                  <span className="font-script-initial pr-1 text-6xl sm:text-8xl lg:text-[7.5rem]">
                    S
                  </span>
                  eduh Lebih Hangat
                </h1>
              </div>
            </div>
          </section>

          {configError && (
            <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-8">
              <div
                role="alert"
                className="rounded-2xl border border-[#E7B6BC] bg-[#FDF2F2] p-4 text-sm text-[#9E222F]"
              >
                <p className="font-semibold">Koneksi database belum aktif</p>
                <p className="mt-1">{configError}</p>
              </div>
            </div>
          )}

          {/* SECTION 2: Editorial Split Story */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-8 sm:py-20">
            <Reveal>
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
                <div className="relative aspect-[4/4] overflow-hidden rounded-[24px] bg-[#22160F] sm:aspect-[5/4]">
                  <img
                    src="/images/editorial-pour.jpg"
                    alt="Menyeduh kopi pour-over dengan timbangan dan teko"
                    className="h-full w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#1A1411]/40 via-transparent to-[#E58A36]/15"
                  />
                </div>

                <div className="flex flex-col justify-between">
                  <h2 className="text-3xl font-light tracking-tight text-[#1A1411] sm:text-5xl sm:leading-[1.08]">
                    <span className="font-script-initial pr-1 text-5xl sm:text-7xl">K</span>
                    opi Nusantara.
                    <br />
                    Seduh Setiap Hari.
                  </h2>

                  <div className="mt-10 grid grid-cols-3 gap-4 border-y border-[#E8E2DC] py-6">
                    <div>
                      <p className="text-2xl font-medium text-[#1A1411] tabular-nums sm:text-3xl">
                        {activeProducts.length}
                      </p>
                      <p className="mt-1 text-xs text-[#635B55]">Produk aktif</p>
                    </div>
                    <div>
                      <p className="text-2xl font-medium text-[#1A1411] tabular-nums sm:text-3xl">
                        {uniqueCategories}
                      </p>
                      <p className="mt-1 text-xs text-[#635B55]">Kategori seduh</p>
                    </div>
                    <div>
                      <p className="text-2xl font-medium text-[#1A1411] tabular-nums sm:text-3xl">
                        {totalCatalogStock}
                      </p>
                      <p className="mt-1 text-xs text-[#635B55]">Total unit stok</p>
                    </div>
                  </div>

                  <p className="mt-6 max-w-md text-sm leading-relaxed text-[#635B55]">
                    Dari pagi yang tenang hingga sore yang fokus, pilih biji kopi single-origin,
                    drip bag praktis, dan alat pour-over lalu pesan langsung dalam satu transaksi
                    tanpa mendaftar akun.
                  </p>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link
                      href="/tentang"
                      className="inline-flex min-h-[44px] items-center rounded-full bg-[#1A1411] px-6 text-xs font-medium text-white transition-colors hover:bg-[#3B2A20] sm:text-sm"
                    >
                      Tentang Kedai Seduh
                    </Link>
                    <Link
                      href="/katalog"
                      className="inline-flex min-h-[44px] items-center rounded-full border border-[#CFC6BD] bg-white px-6 text-xs font-medium text-[#1A1411] transition-colors hover:bg-[#F7F5F2] sm:text-sm"
                    >
                      Lihat Semua Produk
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </section>

          {/* SECTION 3: Koleksi Terbaru (strictly 4 featured products + "Lihat Selengkapnya") */}
          <section
            id="koleksi"
            className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-8 sm:py-16"
          >
            <Reveal>
              <div className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <h2 className="text-3xl font-light tracking-tight text-[#1A1411] sm:text-5xl">
                  <span className="font-script-initial pr-1 text-5xl sm:text-6xl">K</span>
                  oleksi Terbaru
                </h2>

                <div className="flex flex-col gap-3 md:items-end">
                  <p className="max-w-xs text-xs leading-relaxed text-[#635B55] md:text-right">
                    Sangrai terukur. Stok diperbarui langsung. Lihat katalog lengkap untuk seluruh varian kopi dan alat seduh.
                  </p>

                  <Link
                    href="/katalog"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#1A1411] bg-white px-5 text-xs font-semibold text-[#1A1411] transition-colors hover:bg-[#1A1411] hover:text-white sm:text-sm"
                  >
                    <span>Lihat Selengkapnya</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            </Reveal>

            <Reveal delayMs={80}>{renderProductGrid()}</Reveal>
          </section>

          {/* SECTION 4: Dark Editorial Banner */}
          <section className="relative mt-8 overflow-hidden bg-[#1D140E] text-white">
            <img
              src="/images/editorial-banner.jpg"
              alt="Cangkir kopi hangat di tepi jendela pagi"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#1A1411]/75 via-[#2C1E16]/50 to-[#140E0A]/90"
            />

            <Reveal className="relative z-10 mx-auto flex min-h-[380px] max-w-6xl flex-col justify-between px-4 py-12 sm:min-h-[460px] sm:px-8 sm:py-16">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
                <p className="max-w-xs text-2xl font-light leading-snug text-white sm:text-3xl">
                  aroma yang membentuk ruang
                </p>
                <div className="max-w-xs space-y-4">
                  <p className="text-xs leading-relaxed text-white/85 sm:text-sm">
                    Setiap seduhan dirancang untuk menghadirkan kehangatan dan ketenangan di meja kerja maupun rumah Anda.
                  </p>
                  <Link
                    href="/katalog"
                    className="inline-flex min-h-[44px] items-center rounded-full border border-white/40 bg-white/10 px-5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#1A1411]"
                  >
                    Buka Katalog Lengkap
                  </Link>
                </div>
              </div>

              <p
                aria-hidden="true"
                className="mt-10 text-6xl font-light tracking-tight text-white/95 sm:text-8xl lg:text-[9rem] lg:leading-[0.85]"
              >
                <span className="font-script-initial pr-2 text-8xl sm:text-[10rem] lg:text-[12rem]">
                  S
                </span>
                eduh
              </p>
            </Reveal>
          </section>

          {/* SECTION 5: Integrated Guest Checkout Form */}
          <section
            id="checkout"
            aria-label="Formulir pemesanan tanpa login"
            className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-12 pb-32 sm:px-8 sm:pt-16"
          >
            <Reveal>{renderCheckoutForm('page', false)}</Reveal>
          </section>
        </>
      )}

      {/* Floating cart bar when buyer has selected items */}
      {totalItems > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E8E2DC] bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(26,20,17,0.08)] backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#635B55] tabular-nums">
                {totalItems} item di keranjang
              </p>
              <p className="text-base font-semibold text-[#1A1411] tabular-nums">
                {formatRupiah(totalAmount)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1A1411] px-5 text-xs font-semibold text-white hover:bg-[#3B2A20] sm:text-sm"
            >
              <span>Selesaikan Pesanan</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick checkout modal */}
      {checkoutModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Selesaikan pesanan"
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A1411]/60 p-0 sm:items-center sm:p-4"
        >
          <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-[24px] bg-white sm:rounded-[24px]">
            {renderCheckoutForm('modal', true)}
          </div>
        </div>
      )}

      {/* Order lookup modal */}
      {lookupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cek status pesanan"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A1411]/60 p-4"
        >
          <div className="w-full max-w-md rounded-[24px] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#1A1411]">Cek Status Pesanan</h2>
              <button
                type="button"
                onClick={() => setLookupOpen(false)}
                className="min-h-[44px] rounded-full px-3 text-xs font-medium text-[#635B55] hover:bg-[#F7F5F2]"
              >
                Tutup
              </button>
            </div>
            <p className="mt-1 text-xs text-[#635B55]">
              Masukkan kode struk Anda untuk melihat status pesanan terkini.
            </p>
            <form onSubmit={handleLookupSubmit} className="mt-4 space-y-3">
              <label htmlFor="modal-order-code" className="sr-only">
                Kode pesanan
              </label>
              <input
                id="modal-order-code"
                type="text"
                autoFocus
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Contoh: KS-261207-A1B2C3D4"
                className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
              />
              {lookupError && (
                <p role="alert" className="text-xs font-medium text-[#9E222F]">
                  {lookupError}
                </p>
              )}
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-full bg-[#1A1411] px-4 text-sm font-medium text-white hover:bg-[#3B2A20]"
              >
                Lihat Struk Pesanan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
