'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CATEGORY_LABELS, formatRupiah } from '@/lib/format';
import { createBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase/client';
import type { Product, ProductCategory } from '@/lib/types';

interface StorefrontClientProps {
  initialProducts: Product[];
  configError: string | null;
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
}: StorefrontClientProps) {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [category, setCategory] = useState<CategoryFilter>('semua');
  const [query, setQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const [fields, setFields] = useState<CheckoutFields>({
    name: '',
    phone: '',
    address: '',
    note: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Keep catalog stock updated if an admin edits stock or another buyer places an order.
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createBrowserSupabase();

    const channel = supabase
      .channel('storefront-products')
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
  }, []);

  // Close mobile checkout dialog with Escape key.
  useEffect(() => {
    if (!mobileSheetOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileSheetOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSheetOpen]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.is_active) return false;
      if (category !== 'semua' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.origin ?? '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, category, query]);

  const cartLines = useMemo(() => {
    return products
      .filter((p) => (quantities[p.id] ?? 0) > 0)
      .map((p) => ({
        product: p,
        quantity: quantities[p.id],
        subtotal: p.price * quantities[p.id],
      }));
  }, [products, quantities]);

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
    setQuantities((prev) => {
      const copy = { ...prev };
      if (clamped === 0) {
        delete copy[product.id];
      } else {
        copy[product.id] = clamped;
      }
      return copy;
    });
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
      next.address = 'Alamat pengiriman minimal 10 karakter agar kurir mudah menemukan lokasi.';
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

      setQuantities({});
      setMobileSheetOpen(false);
      router.push(`/pesanan/${encodeURIComponent(orderCode as string)}`);
    } catch {
      setSubmitError('Terjadi gangguan jaringan saat mengirim pesanan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  }

  function renderCheckoutPanel(isModal: boolean) {
    return (
      <div className="rounded-xl border border-[#E4D8D1] bg-white p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#E4D8D1] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#1E2B45]">Ringkasan Pesanan</h2>
            <p className="text-xs text-[#5B6472]">
              {totalItems === 0
                ? 'Belum ada produk dipilih'
                : `${totalItems} item dalam keranjang`}
            </p>
          </div>
          {isModal && (
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="min-h-[44px] rounded-lg border border-[#C9B8AE] px-3 text-sm font-medium text-[#1E2B45] hover:bg-[#F7EDE8]"
            >
              Tutup
            </button>
          )}
        </div>

        {cartLines.length === 0 ? (
          <div className="py-6 text-sm text-[#5B6472]">
            Pilih produk dan tentukan jumlah di katalog untuk mulai memesan tanpa login.
          </div>
        ) : (
          <ul className="divide-y divide-[#E4D8D1] py-2">
            {cartLines.map(({ product, quantity, subtotal }) => (
              <li key={product.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#1E2B45]">
                    {product.name}
                  </p>
                  <p className="text-xs text-[#5B6472] tabular-nums">
                    {quantity} x {formatRupiah(product.price)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#1E2B45] tabular-nums">
                    {formatRupiah(subtotal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setItemQty(product, 0)}
                    aria-label={`Hapus ${product.name} dari keranjang`}
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-transparent text-xs font-medium text-[#5B6472] hover:border-[#E4D8D1] hover:bg-[#F7EDE8] hover:text-[#C93644]"
                  >
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t border-[#E4D8D1] pt-3 pb-4">
          <span className="text-sm font-semibold text-[#1E2B45]">Total Bayar</span>
          <span className="text-xl font-bold text-[#C93644] tabular-nums">
            {formatRupiah(totalAmount)}
          </span>
        </div>

        {fieldErrors.cart && (
          <p role="alert" className="mb-3 rounded-lg bg-[#FBE9EB] px-3 py-2 text-sm font-medium text-[#9E222F]">
            {fieldErrors.cart}
          </p>
        )}

        <form onSubmit={handleCheckout} noValidate className="space-y-3.5">
          <div>
            <label
              htmlFor={isModal ? 'm-name' : 'd-name'}
              className="mb-1 block text-sm font-medium text-[#1E2B45]"
            >
              Nama Pemesan
            </label>
            <input
              id={isModal ? 'm-name' : 'd-name'}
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
              className="min-h-[44px] w-full rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs font-medium text-[#C93644]">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor={isModal ? 'm-phone' : 'd-phone'}
              className="mb-1 block text-sm font-medium text-[#1E2B45]"
            >
              Nomor WhatsApp / HP
            </label>
            <input
              id={isModal ? 'm-phone' : 'd-phone'}
              type="tel"
              autoComplete="tel"
              value={fields.phone}
              onChange={(e) => {
                setFields((f) => ({ ...f, phone: e.target.value }));
                setFieldErrors((err) => ({ ...err, phone: undefined }));
              }}
              placeholder="081234567890"
              aria-invalid={Boolean(fieldErrors.phone)}
              className="min-h-[44px] w-full rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
            />
            {fieldErrors.phone && (
              <p className="mt-1 text-xs font-medium text-[#C93644]">{fieldErrors.phone}</p>
            )}
          </div>

          <div>
            <label
              htmlFor={isModal ? 'm-address' : 'd-address'}
              className="mb-1 block text-sm font-medium text-[#1E2B45]"
            >
              Alamat Pengiriman
            </label>
            <textarea
              id={isModal ? 'm-address' : 'd-address'}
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
              className="w-full rounded-lg border border-[#C9B8AE] bg-white px-3 py-2.5 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
            />
            {fieldErrors.address && (
              <p className="mt-1 text-xs font-medium text-[#C93644]">{fieldErrors.address}</p>
            )}
          </div>

          <div>
            <label
              htmlFor={isModal ? 'm-note' : 'd-note'}
              className="mb-1 block text-sm font-medium text-[#1E2B45]"
            >
              Catatan <span className="font-normal text-[#5B6472]">(opsional)</span>
            </label>
            <input
              id={isModal ? 'm-note' : 'd-note'}
              type="text"
              maxLength={300}
              value={fields.note}
              onChange={(e) => {
                setFields((f) => ({ ...f, note: e.target.value }));
                setFieldErrors((err) => ({ ...err, note: undefined }));
              }}
              placeholder="Misal: giling medium untuk V60"
              aria-invalid={Boolean(fieldErrors.note)}
              className="min-h-[44px] w-full rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
            />
            {fieldErrors.note && (
              <p className="mt-1 text-xs font-medium text-[#C93644]">{fieldErrors.note}</p>
            )}
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-[#E7B6BC] bg-[#FBE9EB] px-3 py-2.5 text-sm text-[#9E222F]"
            >
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-lg bg-[#C93644] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#B42F3C] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Mengirim pesanan...' : 'Kirim Pesanan'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-32 sm:px-6 lg:pb-12">
      <section aria-labelledby="store-heading" className="mb-6">
        <h1
          id="store-heading"
          className="text-2xl font-bold tracking-tight text-[#1E2B45] sm:text-3xl"
        >
          Katalog Kopi & Alat Seduh
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#5B6472] sm:text-base">
          Pilih satu atau beberapa produk, atur jumlahnya, lalu kirim pesanan langsung tanpa perlu mendaftar akun.
        </p>
      </section>

      {configError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#E7B6BC] bg-[#FBE9EB] p-4 text-sm text-[#9E222F]"
        >
          <p className="font-semibold">Koneksi database belum aktif</p>
          <p className="mt-1">{configError}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
        <section aria-label="Daftar produk">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filter kategori"
              className="flex flex-wrap gap-2"
            >
              {CATEGORY_OPTIONS.map((opt) => {
                const active = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCategory(opt.value)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                      active
                        ? 'border-[#1E2B45] bg-[#1E2B45] text-white'
                        : 'border-[#C9B8AE] bg-white text-[#1E2B45] hover:bg-[#F7EDE8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="sm:w-60">
              <label htmlFor="search-product" className="sr-only">
                Cari produk
              </label>
              <input
                id="search-product"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama atau asal kopi..."
                className="min-h-[44px] w-full rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
              />
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-[#E4D8D1] bg-white p-8 text-center">
              <p className="text-base font-semibold text-[#1E2B45]">
                {products.length === 0
                  ? 'Belum ada produk di katalog.'
                  : 'Tidak ada produk yang cocok dengan pencarian Anda.'}
              </p>
              <p className="mt-1 text-sm text-[#5B6472]">
                {products.length === 0
                  ? 'Jalankan migrasi dan seed Supabase terlebih dahulu untuk mengisi katalog demo.'
                  : 'Coba ubah kata kunci atau pilih kategori lain.'}
              </p>
              {products.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory('semua');
                    setQuery('');
                  }}
                  className="mt-4 min-h-[44px] rounded-lg border border-[#C9B8AE] bg-white px-4 text-sm font-medium text-[#1E2B45] hover:bg-[#F7EDE8]"
                >
                  Tampilkan Semua Produk
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredProducts.map((product) => {
                const qty = quantities[product.id] ?? 0;
                const outOfStock = product.stock === 0;

                return (
                  <article
                    key={product.id}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition-colors ${
                      qty > 0 ? 'border-[#C93644]' : 'border-[#E4D8D1]'
                    }`}
                  >
                    <div>
                      <div className="mb-3 flex h-28 flex-col justify-between rounded-lg border border-[#E4D8D1] bg-[#F7EDE8] p-3">
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#4D6875]">
                          <span>{CATEGORY_LABELS[product.category]}</span>
                          <span>{product.weight_label ?? ''}</span>
                        </div>
                        <span className="text-xs font-medium text-[#5B6472]">
                          [FOTO PRODUK]
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-[#1E2B45]">
                          {product.name}
                        </h3>
                      </div>

                      {product.origin && (
                        <p className="mt-0.5 text-xs font-medium text-[#4D6875]">
                          {product.origin}
                        </p>
                      )}

                      <p className="mt-2 text-sm text-[#5B6472]">
                        {product.description}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-[#E4D8D1] pt-3">
                      <div className="mb-3 flex items-baseline justify-between gap-2">
                        <span className="text-lg font-bold text-[#1E2B45] tabular-nums">
                          {formatRupiah(product.price)}
                        </span>
                        <span
                          className={`text-xs font-medium tabular-nums ${
                            outOfStock ? 'text-[#C93644]' : 'text-[#5B6472]'
                          }`}
                        >
                          {outOfStock ? 'Stok habis' : `Stok: ${product.stock}`}
                        </span>
                      </div>

                      {qty === 0 ? (
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => setItemQty(product, 1)}
                          className="min-h-[44px] w-full rounded-lg border border-[#1E2B45] bg-white px-4 text-sm font-semibold text-[#1E2B45] transition-colors hover:bg-[#1E2B45] hover:text-white disabled:cursor-not-allowed disabled:border-[#CDD3DC] disabled:text-[#5B6472] disabled:hover:bg-white"
                        >
                          {outOfStock ? 'Stok Habis' : 'Tambah ke Keranjang'}
                        </button>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setItemQty(product, qty - 1)}
                            aria-label={`Kurangi jumlah ${product.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-lg border border-[#C9B8AE] bg-white text-base font-bold text-[#1E2B45] hover:bg-[#F7EDE8]"
                          >
                            -
                          </button>
                          <span
                            aria-live="polite"
                            className="min-w-[3rem] text-center text-sm font-bold text-[#1E2B45] tabular-nums"
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={qty >= product.stock}
                            onClick={() => setItemQty(product, qty + 1)}
                            aria-label={`Tambah jumlah ${product.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-lg border border-[#C9B8AE] bg-white text-base font-bold text-[#1E2B45] hover:bg-[#F7EDE8] disabled:cursor-not-allowed disabled:opacity-50"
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
          )}
        </section>

        <aside aria-label="Formulir pemesanan" className="hidden lg:sticky lg:top-6 lg:block">
          {renderCheckoutPanel(false)}
        </aside>
      </div>

      {/* Fixed bottom summary bar for mobile and tablet viewports */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E4D8D1] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(30,43,69,0.08)] lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#5B6472] tabular-nums">
              {totalItems === 0 ? 'Keranjang kosong' : `${totalItems} item dipilih`}
            </p>
            <p className="text-base font-bold text-[#1E2B45] tabular-nums">
              {formatRupiah(totalAmount)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="min-h-[44px] rounded-lg bg-[#C93644] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#B42F3C]"
          >
            {totalItems > 0 ? 'Isi Data & Pesan' : 'Lihat Keranjang'}
          </button>
        </div>
      </div>

      {mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Checkout pesanan"
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#1E2B45]/50 p-0 sm:items-center sm:p-4 lg:hidden"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-xl bg-[#FBF6F3] p-4 sm:rounded-xl">
            {renderCheckoutPanel(true)}
          </div>
        </div>
      )}
    </main>
  );
}
