import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { AdminDashboardClient } from '@/components/AdminDashboardClient';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Order, Product } from '@/lib/types';

async function AdminLoader() {
  await connection();
  const supabase = await createServerSupabase();
  if (!supabase) {
    redirect('/admin/login');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/admin/login');
  }

  const { data: adminRow } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!adminRow) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBF6F3] px-4">
        <div className="max-w-md rounded-xl border border-[#E7B6BC] bg-white p-6">
          <h1 className="text-lg font-bold text-[#1E2B45]">Akses Ditolak</h1>
          <p className="mt-2 text-sm text-[#5B6472]">
            Akun <span className="font-semibold text-[#1E2B45]">{user.email}</span> tidak
            terdaftar di tabel admin. Hubungi pemilik project untuk menambahkan user ID Anda ke{' '}
            <code>public.admin_users</code>.
          </p>
          <div className="mt-4 flex gap-2">
            <Link
              href="/admin/login"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1E2B45] px-4 text-sm font-semibold text-white"
            >
              Ganti Akun
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[#C9B8AE] px-4 text-sm font-medium text-[#1E2B45]"
            >
              Ke Toko
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const [{ data: orders, error: ordersError }, { data: products }] =
    await Promise.all([
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase.from('products').select('*').order('category').order('name'),
    ]);

  if (ordersError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div
          role="alert"
          className="rounded-2xl border border-[#F3C6CB] bg-[#FDF2F2] p-5 text-sm text-[#9E222F]"
        >
          Gagal memuat data pesanan: {ordersError.message}
        </div>
      </main>
    );
  }

  return (
    <AdminDashboardClient
      initialOrders={(orders ?? []) as Order[]}
      initialProducts={(products ?? []) as Product[]}
      adminEmail={user.email ?? 'Admin'}
      serverNowIso={new Date().toISOString()}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <p className="text-sm font-medium text-[#5B6472]">
            Memuat dashboard admin...
          </p>
        </main>
      }
    >
      <AdminLoader />
    </Suspense>
  );
}
