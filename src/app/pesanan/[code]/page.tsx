import { Suspense } from 'react';
import { connection } from 'next/server';
import { StoreHeader } from '@/components/StoreHeader';
import { OrderReceiptClient } from '@/components/OrderReceiptClient';
import { createServerSupabase } from '@/lib/supabase/server';
import type { OrderReceipt } from '@/lib/types';

async function ReceiptLoader({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await connection();
  const { code } = await params;
  const decodedCode = decodeURIComponent(code).trim().toUpperCase();
  const supabase = await createServerSupabase();

  if (!supabase) {
    return (
      <OrderReceiptClient
        initialReceipt={null}
        requestedCode={decodedCode}
        loadError="Koneksi Supabase belum dikonfigurasi pada environment aplikasi."
      />
    );
  }

  const { data, error } = await supabase.rpc('get_order_by_code', {
    p_code: decodedCode,
  });

  if (error) {
    return (
      <OrderReceiptClient
        initialReceipt={null}
        requestedCode={decodedCode}
        loadError={error.message}
      />
    );
  }

  return (
    <OrderReceiptClient
      initialReceipt={(data as OrderReceipt) ?? null}
      requestedCode={decodedCode}
      loadError={null}
    />
  );
}

export default function OrderReceiptPage(props: PageProps<'/pesanan/[code]'>) {
  return (
    <>
      <StoreHeader />
      <Suspense
        fallback={
          <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
            <p className="text-sm font-medium text-[#5B6472]">
              Memuat rincian pesanan...
            </p>
          </main>
        }
      >
        <ReceiptLoader params={props.params} />
      </Suspense>
    </>
  );
}
