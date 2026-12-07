import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { StorefrontClient } from '@/components/StorefrontClient';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Product } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Katalog Lengkap | Kedai Seduh',
  description:
    'Jelajahi seluruh biji kopi nusantara, drip bag, dan alat seduh manual Kedai Seduh lalu pesan tanpa akun.',
};

async function CatalogLoader() {
  await connection();
  const supabase = await createServerSupabase();

  if (!supabase) {
    return (
      <StorefrontClient
        mode="catalog"
        initialProducts={[]}
        configError="Salin .env.example menjadi .env.local lalu isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY."
      />
    );
  }

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('category')
    .order('name');

  if (error) {
    return (
      <StorefrontClient
        mode="catalog"
        initialProducts={[]}
        configError={`Gagal mengambil katalog dari Supabase: ${error.message}`}
      />
    );
  }

  return (
    <StorefrontClient
      mode="catalog"
      initialProducts={(data ?? []) as Product[]}
      configError={null}
    />
  );
}

export default function KatalogPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-white px-4">
          <p className="text-sm font-medium text-[#635B55]">
            Memuat katalog lengkap Kedai Seduh...
          </p>
        </main>
      }
    >
      <CatalogLoader />
    </Suspense>
  );
}
