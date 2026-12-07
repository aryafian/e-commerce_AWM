'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StoreHeader } from '@/components/StoreHeader';
import { createBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase/client';

type AuthTab = 'login' | 'register' | 'lookup';

const SHOWCASE_SLIDES = [
  {
    image: '/images/editorial-pour.jpg',
    alt: 'Proses menyeduh kopi pour-over manual di meja kayu hangat',
    quote:
      'Pantau setiap pesanan tamu yang masuk secara real-time tanpa perlu memuat ulang halaman dashboard.',
    title: 'Pemantauan Real-time',
    subtitle: 'Dashboard Operasional Kedai Seduh',
  },
  {
    image: '/images/hero-slide-2.jpg',
    alt: 'Secangkir kopi hangat di atas meja kafe',
    quote:
      'Stok produk berkurang otomatis saat pesanan masuk dan langsung kembali jika pesanan dibatalkan.',
    title: 'Sinkronisasi Stok Otomatis',
    subtitle: 'Terhubung Langsung dengan Katalog',
  },
  {
    image: '/images/editorial-banner.jpg',
    alt: 'Cangkir kopi pagi di dekat jendela dengan cahaya hangat',
    quote:
      'Filter transaksi berdasarkan rentang waktu lalu unduh laporan penjualan dalam format CSV siap olah.',
    title: 'Laporan Penjualan Harian',
    subtitle: 'Ringkasan Omzet & Produk Terlaris',
  },
];

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-6.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.17 4.49" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<AuthTab>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  const [orderCode, setOrderCode] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [slideIndex, setSlideIndex] = useState(0);
  const activeSlide = SHOWCASE_SLIDES[slideIndex];

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Masukkan email dan kata sandi.');
      return;
    }

    if (!isSupabaseConfigured()) {
      setError(
        'Konfigurasi Supabase belum diisi. Lengkapi .env.local terlebih dahulu.'
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createBrowserSupabase();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError || !data.user) {
        setError('Email atau kata sandi salah.');
        return;
      }

      const { data: adminRow } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', data.user.id)
        .maybeSingle();

      // Admins go to /admin; customer accounts go to /katalog.
      router.push(adminRow ? '/admin' : '/katalog');
      router.refresh();
    } catch {
      setError('Terjadi gangguan jaringan saat masuk. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim();

    if (cleanName.length < 2) {
      setRegError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setRegError('Masukkan alamat email yang valid.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (regPassword !== regConfirm) {
      setRegError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    if (!isSupabaseConfigured()) {
      setRegError(
        'Konfigurasi Supabase belum diisi. Lengkapi .env.local terlebih dahulu.'
      );
      return;
    }

    setRegLoading(true);
    try {
      const supabase = createBrowserSupabase();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: regPassword,
        options: {
          data: {
            full_name: cleanName,
            role: 'customer',
          },
        },
      });

      if (signUpError) {
        setRegError(`Gagal mendaftar: ${signUpError.message}`);
        return;
      }

      if (data.session) {
        router.push('/katalog');
        router.refresh();
        return;
      }

      setRegSuccess(
        'Akun pelanggan berhasil dibuat. Periksa email Anda untuk konfirmasi sebelum masuk.'
      );
      setRegPassword('');
      setRegConfirm('');
    } catch {
      setRegError('Terjadi gangguan jaringan saat mendaftar. Silakan coba lagi.');
    } finally {
      setRegLoading(false);
    }
  }

  function handleLookupSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = orderCode.trim().toUpperCase();
    if (!cleaned) {
      setLookupError('Masukkan kode pesanan terlebih dahulu.');
      return;
    }
    setLookupError(null);
    router.push(`/pesanan/${encodeURIComponent(cleaned)}`);
  }

  function prevSlide() {
    setSlideIndex((prev) => (prev - 1 + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length);
  }

  function nextSlide() {
    setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F2] text-[#1A1411]">
      <StoreHeader activePath="/admin" />

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-[28px] border border-[#E8E2DC] bg-white p-3 shadow-[0_12px_40px_rgba(26,20,17,0.06)] lg:grid-cols-2 lg:gap-3">
          {/* Left column: segmented mode pill + centered form */}
          <div className="flex flex-col justify-between px-3 py-6 sm:px-10 sm:py-10">
            <div className="mx-auto w-full max-w-sm">
              {/* Top segmented pill switcher */}
              <div className="mb-6 flex justify-center sm:mb-7">
                <div
                  role="tablist"
                  aria-label="Pilih mode akses"
                  className="grid w-full grid-cols-3 rounded-xl border border-[#E8E2DC] bg-[#F7F5F2] p-1 sm:inline-flex sm:w-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    onClick={() => {
                      setTab('login');
                      setError(null);
                    }}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors sm:px-3.5 ${
                      tab === 'login'
                        ? 'bg-white text-[#1A1411] shadow-xs'
                        : 'text-[#635B55] hover:text-[#1A1411]'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'register'}
                    onClick={() => {
                      setTab('register');
                      setRegError(null);
                      setRegSuccess(null);
                    }}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors sm:px-3.5 ${
                      tab === 'register'
                        ? 'bg-white text-[#1A1411] shadow-xs'
                        : 'text-[#635B55] hover:text-[#1A1411]'
                    }`}
                  >
                    Daftar Akun
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'lookup'}
                    onClick={() => {
                      setTab('lookup');
                      setLookupError(null);
                    }}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors sm:px-3.5 ${
                      tab === 'lookup'
                        ? 'bg-white text-[#1A1411] shadow-xs'
                        : 'text-[#635B55] hover:text-[#1A1411]'
                    }`}
                  >
                    Cek Pesanan
                  </button>
                </div>
              </div>

              {tab === 'login' && (
                <>
                  <div className="text-center">
                    <h1 className="text-2xl font-semibold tracking-tight text-[#1A1411]">
                      Selamat Datang
                    </h1>
                    <p className="mt-1.5 text-sm text-[#635B55]">
                      Masukkan email dan kata sandi akun pelanggan atau admin Anda.
                    </p>
                  </div>

                  <form
                    onSubmit={handleLoginSubmit}
                    noValidate
                    className="mt-7 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="login-email"
                        className="mb-1.5 block text-xs font-medium text-[#1A1411]"
                      >
                        Alamat email
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Masukkan alamat email Anda"
                        className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="mb-1.5 block text-xs font-medium text-[#1A1411]"
                      >
                        Kata sandi
                      </label>
                      <div className="relative">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Masukkan kata sandi"
                          className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white pr-12 pl-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? 'Sembunyikan kata sandi'
                              : 'Tampilkan kata sandi'
                          }
                          className="absolute inset-y-0 right-1 inline-flex min-w-[40px] items-center justify-center rounded-lg text-[#635B55] hover:text-[#1A1411]"
                        >
                          <EyeIcon open={showPassword} />
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#E7B6BC] bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-medium text-[#9E222F]"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[48px] w-full rounded-xl bg-[#1A1411] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3B2A20] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading ? 'Memeriksa akun...' : 'Masuk'}
                    </button>
                  </form>
                </>
              )}

              {tab === 'register' && (
                <>
                  <div className="text-center">
                    <h1 className="text-2xl font-semibold tracking-tight text-[#1A1411]">
                      Daftar Akun Pelanggan
                    </h1>
                    <p className="mt-1.5 text-sm text-[#635B55]">
                      Buat akun customer untuk pengalaman berbelanja di Kedai Seduh.
                    </p>
                  </div>

                  <form
                    onSubmit={handleRegisterSubmit}
                    noValidate
                    className="mt-6 space-y-3.5"
                  >
                    <div>
                      <label
                        htmlFor="reg-name"
                        className="mb-1 block text-xs font-medium text-[#1A1411]"
                      >
                        Nama lengkap
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        autoComplete="name"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Nama lengkap Anda"
                        className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-email"
                        className="mb-1 block text-xs font-medium text-[#1A1411]"
                      >
                        Alamat email
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-password"
                        className="mb-1 block text-xs font-medium text-[#1A1411]"
                      >
                        Kata sandi
                      </label>
                      <div className="relative">
                        <input
                          id="reg-password"
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Minimal 6 karakter"
                          className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white pr-12 pl-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((prev) => !prev)}
                          aria-label={
                            showRegPassword
                              ? 'Sembunyikan kata sandi'
                              : 'Tampilkan kata sandi'
                          }
                          className="absolute inset-y-0 right-1 inline-flex min-w-[40px] items-center justify-center rounded-lg text-[#635B55] hover:text-[#1A1411]"
                        >
                          <EyeIcon open={showRegPassword} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-confirm"
                        className="mb-1 block text-xs font-medium text-[#1A1411]"
                      >
                        Konfirmasi kata sandi
                      </label>
                      <input
                        id="reg-confirm"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        placeholder="Ulangi kata sandi"
                        className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                      />
                    </div>

                    {regError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#E7B6BC] bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-medium text-[#9E222F]"
                      >
                        {regError}
                      </div>
                    )}

                    {regSuccess && (
                      <div
                        role="status"
                        className="rounded-xl border border-[#B6CFD4] bg-[#E6EFEF] px-3.5 py-2.5 text-xs font-medium text-[#284B55]"
                      >
                        {regSuccess}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={regLoading}
                      className="min-h-[48px] w-full rounded-xl bg-[#1A1411] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3B2A20] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {regLoading ? 'Mendaftarkan akun...' : 'Daftar Akun'}
                    </button>
                  </form>
                </>
              )}

              {tab === 'lookup' && (
                <>
                  <div className="text-center">
                    <h1 className="text-2xl font-semibold tracking-tight text-[#1A1411]">
                      Lacak Pesanan
                    </h1>
                    <p className="mt-1.5 text-sm text-[#635B55]">
                      Pelanggan tamu dapat melacak pesanan dengan memasukkan kode struk.
                    </p>
                  </div>

                  <form
                    onSubmit={handleLookupSubmit}
                    noValidate
                    className="mt-7 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="login-order-code"
                        className="mb-1.5 block text-xs font-medium text-[#1A1411]"
                      >
                        Kode pesanan
                      </label>
                      <input
                        id="login-order-code"
                        type="text"
                        value={orderCode}
                        onChange={(e) => setOrderCode(e.target.value)}
                        placeholder="Contoh: KS-261207-A1B2C3D4"
                        className="min-h-[44px] w-full rounded-xl border border-[#CFC6BD] bg-white px-3.5 text-sm text-[#1A1411] placeholder:text-[#635B55]"
                      />
                    </div>

                    {lookupError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#E7B6BC] bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-medium text-[#9E222F]"
                      >
                        {lookupError}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="min-h-[48px] w-full rounded-xl bg-[#1A1411] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3B2A20]"
                    >
                      Lihat Status Pesanan
                    </button>
                  </form>
                </>
              )}

              <div className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-[#E8E2DC]" />
                <span className="text-[11px] font-medium text-[#635B55]">ATAU</span>
                <span className="h-px flex-1 bg-[#E8E2DC]" />
              </div>

              <div className="space-y-2.5">
                {tab !== 'register' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('register');
                      setRegError(null);
                      setRegSuccess(null);
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#E8E2DC] bg-white px-4 text-sm font-medium text-[#1A1411] transition-colors hover:bg-[#F7F5F2]"
                  >
                    Daftar Akun
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('login');
                      setError(null);
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#E8E2DC] bg-white px-4 text-sm font-medium text-[#1A1411] transition-colors hover:bg-[#F7F5F2]"
                  >
                    Sudah Punya Akun? Masuk
                  </button>
                )}

                <Link
                  href="/"
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#E8E2DC] bg-white px-4 text-sm font-medium text-[#1A1411] transition-colors hover:bg-[#F7F5F2]"
                >
                  Kembali ke Beranda
                </Link>
              </div>
            </div>

            <p className="mt-8 text-center text-xs text-[#635B55]">
              Pendaftaran akun hanya untuk pelanggan; akses dashboard admin khusus akun terdaftar.
            </p>
          </div>

          {/* Right column: editorial coffee visual + frosted overlay card with slide arrows */}
          <div className="relative hidden min-h-[380px] overflow-hidden rounded-[22px] bg-[#22160F] lg:block lg:min-h-[580px]">
            {SHOWCASE_SLIDES.map((slide, idx) => (
              <img
                key={slide.image}
                src={slide.image}
                alt={slide.alt}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                  idx === slideIndex ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ))}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#1A1411]/75 via-[#1A1411]/15 to-transparent"
            />

            <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/25 bg-[#1A1411]/65 p-5 text-white backdrop-blur-md sm:inset-x-5 sm:bottom-5 sm:p-6">
              <p className="text-sm leading-relaxed text-white/95 sm:text-base">
                &ldquo;{activeSlide.quote}&rdquo;
              </p>

              <div className="mt-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">
                    {activeSlide.title}
                  </p>
                  <p className="text-xs text-white/80">{activeSlide.subtitle}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={prevSlide}
                    aria-label="Slide sebelumnya"
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-white/30 bg-white/10 text-sm text-white transition-colors hover:bg-white/25"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={nextSlide}
                    aria-label="Slide berikutnya"
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-white/30 bg-white/10 text-sm text-white transition-colors hover:bg-white/25"
                  >
                    →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
