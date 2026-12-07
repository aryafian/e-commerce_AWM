import { Suspense } from 'react';
import { connection } from 'next/server';
import { StoreHeader } from '@/components/StoreHeader';
import { StorefrontClient } from '@/components/StorefrontClient';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Product } from '@/lib/types';

async function StorefrontLoader() {
  await connection();
  const supabase = await createServerSupabase();

  if (!supabase) {
    return (
      <StorefrontClient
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
        initialProducts={[]}
        configError={`Gagal mengambil katalog dari Supabase: ${error.message}`}
      />
    );
  }

  return (
    <StorefrontClient
      initialProducts={(data ?? []) as Product[]}
      configError={null}
    />
  );
}

function StorefrontLoadingFallback() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <p className="text-sm font-medium text-[#5B6472]">
        Memuat katalog produk Kedai Seduh...
      </p>
    </main>
  );
}

export default function HomePage() {
  return (
    <>
      <StoreHeader />
      <Suspense fallback={<StorefrontLoadingFallback />}>
        <StorefrontLoader />
      </Suspense>
    </>
  );
}
