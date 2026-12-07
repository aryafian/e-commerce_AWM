'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AwmBar } from '@/components/AwmBar';
import { StoreHeader } from '@/components/StoreHeader';
import { createBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase/client';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Masukkan email dan kata sandi admin.');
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

      if (!adminRow) {
        await supabase.auth.signOut();
        setError('Akun ini tidak terdaftar sebagai admin Kedai Seduh.');
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setError('Terjadi gangguan jaringan saat masuk. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F2]">
      <StoreHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-[24px] border border-[#E8E2DC] bg-white">
        <AwmBar />

        <div className="p-6 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium text-[#635B55]">Kedai Seduh</p>
            <h1 className="mt-1 text-2xl font-light tracking-tight text-[#1A1411]">
              <span className="font-script-initial pr-0.5 text-4xl">M</span>asuk Panel Admin
            </h1>
            <p className="mt-1.5 text-sm text-[#635B55]">
              Gunakan akun admin yang terdaftar untuk memantau pesanan secara real-time.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1 block text-sm font-medium text-[#1E2B45]"
              >
                Email Admin
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@kedaiseduh.id"
                className="min-h-[44px] w-full rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1 block text-sm font-medium text-[#1E2B45]"
              >
                Kata Sandi
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="min-h-[44px] w-full rounded-lg border border-[#C9B8AE] bg-white px-3 text-sm text-[#1E2B45] placeholder:text-[#5B6472]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[#E7B6BC] bg-[#FBE9EB] px-3 py-2.5 text-sm font-medium text-[#9E222F]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] w-full rounded-full bg-[#1A1411] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#3B2A20] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Memeriksa akun...' : 'Masuk ke Dashboard'}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E4D8D1] pt-4 text-center">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#4D6875] hover:bg-[#F7EDE8] hover:text-[#1E2B45]"
            >
              Kembali ke Halaman Toko
            </Link>
          </div>
        </div>
      </div>
      </main>
    </div>
  );
}
