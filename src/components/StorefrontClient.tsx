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
import { SiteFooter } from './SiteFooter';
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

const HERO_SLIDES = [
  {
    src: '/images/hero-coffee.jpg',
    alt: 'Seduh kopi pour-over manual dengan teko leher angsa',
  },
  {
    src: '/images/hero-slide-2.jpg',
    alt: 'Secangkir kopi hangat dengan latte art di meja kayu',
  },
  {
    src: '/images/prod-beans-2.jpg',
    alt: 'Biji kopi sangrai pilihan siap digiling',
  },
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);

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
    if (mode !== 'landing') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (!checkoutModalOpen && !mobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setCheckoutModalOpen(false);
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkoutModalOpen, mobileMenuOpen]);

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
              className="mt-4 min-h-[44px] rounded-full bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] px-5 text-xs font-medium text-white transition-all hover:from-[#5E493A] hover:to-[#3E2F24]"
            >
              Tampilkan Semua
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {displayedProducts.map((product) => {
          const qty = quantities[product.id] ?? 0;
          const outOfStock = product.stock === 0;
          const isSelected = qty > 0;

          return (
            <article
              key={product.id}
              className={`group flex flex-col justify-between overflow-hidden rounded-[22px] border p-4 transition-all duration-200 ${
                isSelected
                  ? 'border-[#5E493A] bg-gradient-to-b from-[#BFB09E] via-[#8A7360] to-[#4E3C2F] text-white'
                  : `${
                      mode === 'catalog' ? 'bg-white' : 'bg-[#F7F5F2]'
                    } border-[#E8E2DC] text-[#1A1411] hover:border-[#5E493A] hover:bg-gradient-to-b hover:from-[#BFB09E] hover:via-[#8A7360] hover:to-[#4E3C2F] hover:text-white focus-within:border-[#5E493A] focus-within:bg-gradient-to-b focus-within:from-[#BFB09E] focus-within:via-[#8A7360] focus-within:to-[#4E3C2F] focus-within:text-white`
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
                    className={`shrink-0 text-[10px] font-medium uppercase transition-colors ${
                      isSelected
                        ? 'text-white/85'
                        : 'text-[#635B55] group-hover:text-white/85 group-focus-within:text-white/85'
                    }`}
                  >
                    {CATEGORY_LABELS[product.category]}
                  </span>
                </div>

                <p
                  className={`mt-1 line-clamp-2 text-xs transition-colors ${
                    isSelected
                      ? 'text-white/85'
                      : 'text-[#635B55] group-hover:text-white/85 group-focus-within:text-white/85'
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
                    className={`text-[11px] tabular-nums transition-colors ${
                      isSelected
                        ? 'text-white/85'
                        : 'text-[#635B55] group-hover:text-white/85 group-focus-within:text-white/85'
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
                    className="min-h-[44px] rounded-full bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] px-4 text-xs font-medium text-white transition-colors hover:from-[#5E493A] hover:to-[#3E2F24] group-hover:bg-none group-hover:bg-white group-hover:text-[#1A1411] group-focus-within:bg-none group-focus-within:bg-white group-focus-within:text-[#1A1411] disabled:cursor-not-allowed disabled:opacity-50"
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
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] px-6 text-sm font-medium text-white transition-colors hover:from-[#5E493A] hover:to-[#3E2F24] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Mengirim pesanan...' : 'Kirim Pesanan Sekarang'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen text-[#1A1411] ${
        mode === 'catalog' ? 'bg-[#F4EFEA]' : 'bg-white'
      }`}
    >
      {mode === 'catalog' ? (
        <>
          <StoreHeader
            activePath="/katalog"
            onCartClick={() => setCheckoutModalOpen(true)}
          />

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

            <div className="mb-8 flex flex-col justify-between gap-6 xl:flex-row xl:items-end">
              <div>
                <h1 className="text-3xl font-light tracking-tight text-[#1A1411] sm:text-5xl">
                  <span className="font-script-initial pr-1 text-5xl sm:text-6xl">K</span>
                  atalog Lengkap
                </h1>
                <p className="mt-2 max-w-md text-sm text-[#635B55]">
                  Semua varian biji kopi nusantara, drip bag praktis, dan alat seduh manual. Pilih beberapa produk sekaligus lalu kirim pesanan tanpa akun.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                {CATEGORY_OPTIONS.map((opt) => {
                  const active = category === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCategory(opt.value)}
                      aria-pressed={active}
                      className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'border-[#5E493A] bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] text-white'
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
                  className="min-h-[40px] w-full min-w-0 rounded-full border border-[#CFC6BD] bg-white px-4 text-xs text-[#1A1411] placeholder:text-[#635B55] sm:w-44 lg:w-48"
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
              scrolled || mobileMenuOpen
                ? 'border-b border-[#E8E2DC] bg-white/95 text-[#1A1411] shadow-[0_4px_20px_rgba(26,20,17,0.06)] backdrop-blur-md'
                : 'border-b border-transparent bg-transparent text-white'
            }`}
          >
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-8">
              <Link
                href="/"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-base font-medium tracking-tight"
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-2.5 w-2.5 rounded-full transition-colors ${
                    scrolled || mobileMenuOpen ? 'bg-[#9A4D18]' : 'bg-white'
                  }`}
                />
                <span>Kedai Seduh</span>
              </Link>

              <nav
                aria-label="Navigasi utama"
                className={`hidden items-center gap-1 rounded-full border px-2 py-1 transition-colors md:flex ${
                  scrolled || mobileMenuOpen
                    ? 'border-[#E8E2DC] bg-[#F7F5F2]'
                    : 'border-white/25 bg-black/20 backdrop-blur-sm'
                }`}
              >
                <Link
                  href="/katalog"
                  className={`inline-flex min-h-[40px] items-center justify-center rounded-full px-3.5 text-sm font-medium transition-colors ${
                    scrolled || mobileMenuOpen
                      ? 'text-[#1A1411] hover:bg-white'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Katalog
                </Link>
                <Link
                  href="/tentang"
                  className={`inline-flex min-h-[40px] items-center justify-center rounded-full px-3.5 text-sm font-medium transition-colors ${
                    scrolled || mobileMenuOpen
                      ? 'text-[#1A1411] hover:bg-white'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Tentang
                </Link>
                <Link
                  href="/cek-pesanan"
                  className={`inline-flex min-h-[40px] items-center justify-center rounded-full px-3.5 text-sm font-medium transition-colors ${
                    scrolled || mobileMenuOpen
                      ? 'text-[#1A1411] hover:bg-white'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Cek Pesanan
                </Link>
              </nav>

              <div className="flex shrink-0 items-center gap-2">
                {totalItems > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCheckoutModalOpen(true)}
                    aria-label={`Buka keranjang (${totalItems} item)`}
                    className={`relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border bg-transparent transition-colors ${
                      scrolled || mobileMenuOpen
                        ? 'border-[#1A1411]/35 text-[#1A1411] hover:bg-[#1A1411]/5'
                        : 'border-white/50 text-white hover:bg-white/15'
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
                      <circle cx="9" cy="20" r="1.5" />
                      <circle cx="18" cy="20" r="1.5" />
                      <path d="M2 3h3l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.5L21.5 7H6.2" />
                    </svg>
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#9A4D18] px-1 text-[11px] font-bold text-white tabular-nums">
                      {totalItems}
                    </span>
                  </button>
                ) : (
                  <a
                    href="#koleksi"
                    className={`inline-flex min-h-[44px] items-center justify-center rounded-full border bg-transparent px-4 text-xs font-semibold transition-colors sm:px-5 sm:text-sm ${
                      scrolled || mobileMenuOpen
                        ? 'border-[#1A1411]/35 text-[#1A1411] hover:bg-[#1A1411]/5'
                        : 'border-white/50 text-white hover:bg-white/15'
                    }`}
                  >
                    Pesan
                  </a>
                )}

                <Link
                  href="/admin"
                  aria-label="Masuk akun / Panel Admin"
                  title="Masuk akun / Panel Admin"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border bg-transparent transition-colors ${
                    scrolled || mobileMenuOpen
                      ? 'border-[#1A1411]/30 text-[#1A1411] hover:bg-[#1A1411]/5'
                      : 'border-white/50 text-white hover:bg-white/15'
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
                  className={`inline-flex min-h-[44px] items-center justify-center rounded-full border bg-transparent px-3.5 text-xs font-semibold transition-colors md:hidden ${
                    scrolled || mobileMenuOpen
                      ? 'border-[#1A1411]/30 text-[#1A1411] hover:bg-[#1A1411]/5'
                      : 'border-white/50 text-white hover:bg-white/15'
                  }`}
                >
                  {mobileMenuOpen ? 'Tutup' : 'Menu'}
                </button>
              </div>
            </div>

            {mobileMenuOpen && (
              <nav
                aria-label="Navigasi mobile"
                className="border-t border-[#E8E2DC] bg-white px-4 py-3 md:hidden"
              >
                <div className="flex flex-col gap-1.5">
                  <Link
                    href="/katalog"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#F7F5F2] px-4 text-sm font-medium text-[#1A1411] hover:bg-[#ECE5DE]"
                  >
                    Katalog
                  </Link>
                  <Link
                    href="/tentang"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#F7F5F2] px-4 text-sm font-medium text-[#1A1411] hover:bg-[#ECE5DE]"
                  >
                    Tentang
                  </Link>
                  <Link
                    href="/cek-pesanan"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#F7F5F2] px-4 text-sm font-medium text-[#1A1411] hover:bg-[#ECE5DE]"
                  >
                    Cek Pesanan
                  </Link>
                </div>
              </nav>
            )}
          </header>

          {/* SECTION 1: Full-bleed warm amber-espresso editorial hero with 3 rotating slides */}
          <section className="relative overflow-hidden bg-[#22160F] text-white">
            {HERO_SLIDES.map((slide, idx) => (
              <img
                key={slide.src}
                src={slide.src}
                alt={slide.alt}
                className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ${
                  idx === heroIndex ? 'opacity-70' : 'opacity-0'
                }`}
              />
            ))}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#E58A36]/75 via-[#7A3F18]/45 to-[#160F0B]/95"
            />

            <div className="relative z-10 mx-auto flex min-h-[520px] max-w-6xl flex-col justify-end px-4 pt-24 pb-8 sm:min-h-[680px] sm:px-8 sm:pt-32 sm:pb-14">
              <div className="flex flex-col gap-6 sm:gap-10">
                <div
                  className="hero-rise grid grid-cols-3 gap-2 sm:flex sm:max-w-[230px] sm:flex-col sm:gap-2.5"
                  style={{ animationDelay: '90ms' }}
                >
                  <div className="rounded-xl border border-white/25 bg-[#1A1411]/45 px-3 py-2 backdrop-blur-sm sm:px-4 sm:py-2.5">
                    <p className="text-xs font-semibold text-white tabular-nums sm:text-sm">
                      {activeProducts.length} Varian
                    </p>
                    <p className="text-[10px] text-white/85 sm:text-[11px]">
                      Kopi &amp; alat aktif
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/25 bg-[#1A1411]/45 px-3 py-2 backdrop-blur-sm sm:px-4 sm:py-2.5">
                    <p className="text-xs font-semibold text-white tabular-nums sm:text-sm">
                      {totalCatalogStock} Unit
                    </p>
                    <p className="text-[10px] text-white/85 sm:text-[11px]">
                      Stok siap kirim
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/25 bg-[#1A1411]/45 px-3 py-2 backdrop-blur-sm sm:px-4 sm:py-2.5">
                    <p className="text-xs font-semibold text-white sm:text-sm">
                      Tanpa Login
                    </p>
                    <p className="text-[10px] text-white/85 sm:text-[11px]">
                      Pesan langsung
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4">
                  <h1
                    className="hero-rise text-3xl font-light tracking-tight text-white sm:text-6xl lg:text-[5.5rem] lg:leading-[0.95]"
                    style={{ animationDelay: '200ms' }}
                  >
                    <span className="font-script-initial pr-1 text-5xl sm:text-8xl lg:text-[7.5rem]">
                      S
                    </span>
                    eduh Lebih Hangat
                  </h1>

                  <div
                    role="group"
                    aria-label="Pilih foto hero"
                    className="flex items-center gap-2 pb-1"
                  >
                    {HERO_SLIDES.map((slide, idx) => (
                      <button
                        key={slide.src}
                        type="button"
                        onClick={() => setHeroIndex(idx)}
                        aria-label={`Slide ${idx + 1}: ${slide.alt}`}
                        aria-pressed={idx === heroIndex}
                        className={`h-2.5 rounded-full transition-all ${
                          idx === heroIndex
                            ? 'w-7 bg-white'
                            : 'w-2.5 bg-white/45 hover:bg-white/75'
                        }`}
                      />
                    ))}
                  </div>
                </div>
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
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] px-6 text-xs font-medium text-white transition-colors hover:from-[#5E493A] hover:to-[#3E2F24] sm:text-sm"
                    >
                      Tentang Kedai Seduh
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </section>

          {/* SECTION 3: Koleksi Terbaru (strictly 4 products, no extra button) */}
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

                <p className="max-w-xs text-xs leading-relaxed text-[#635B55] md:text-right">
                  Sangrai terukur. Stok diperbarui langsung. Kunjungi halaman Katalog untuk melihat seluruh varian.
                </p>
              </div>
            </Reveal>

            <Reveal delayMs={80}>{renderProductGrid()}</Reveal>

            <div className="mt-8 flex justify-center">
              <Link
                href="/katalog"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#CFC6BD] bg-white px-6 text-xs font-medium text-[#1A1411] transition-colors hover:bg-[#F7F5F2] sm:text-sm"
              >
                Lihat Semua Produk
              </Link>
            </div>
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
                <p className="max-w-xs text-xs leading-relaxed text-white/85 sm:text-sm">
                  Setiap seduhan dirancang untuk menghadirkan kehangatan dan ketenangan di meja kerja maupun rumah Anda.
                </p>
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

          <SiteFooter />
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
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-gradient-to-b from-[#6B5443] to-[#4E3C2F] px-5 text-xs font-semibold text-white transition-colors hover:from-[#5E493A] hover:to-[#3E2F24] sm:text-sm"
            >
              Selesaikan Pesanan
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1A1411]/60 p-0 sm:items-center sm:p-4"
        >
          <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-[24px] bg-white sm:rounded-[24px]">
            {renderCheckoutForm('modal', true)}
          </div>
        </div>
      )}
    </div>
  );
}
