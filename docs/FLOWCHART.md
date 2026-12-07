# Flowchart & Alur Pikir Sistem

Dokumen ini menjelaskan alur kerja utama pada aplikasi Kedai Seduh, baik dari sisi pelanggan (Storefront & Guest Checkout) maupun pengelola (Admin Real-time Dashboard).

## 1. Alur Pemesanan Tanpa Login (Guest Checkout)

```mermaid
flowchart TD
    A[Pelanggan buka / atau /katalog] --> B[Muat katalog produk aktif dari Supabase]
    B --> C[Pilih multi-produk & atur jumlah -/+]
    C --> D[Simpan keranjang di localStorage lintas halaman]
    D --> E[Buka form checkout di /katalog atau modal keranjang]
    E --> F[Isi Nama, Nomor HP, Alamat, Catatan]
    F --> G{Validasi form klien lolos?}
    G -- Tidak --> H[Tampilkan pesan error di bawah field]
    H --> F
    G -- Ya --> I[Panggil RPC place_order di Supabase]
    I --> J{Cek produk & kunci baris FOR UPDATE di DB}
    J -- Stok kurang / nonaktif --> K[Kembalikan error STOK_KURANG & refresh katalog]
    K --> C
    J -- Stok cukup --> L[Simpan orders + order_items & kurangi stok]
    L --> M[Kembalikan kode struk KS-YYMMDD-XXXXXXXX]
    M --> N[Kosongkan keranjang & arahkan ke /pesanan/kode]
```

## 2. Alur Autentikasi & Panel Admin Real-time

```mermaid
flowchart TD
    A[Pengguna klik ikon profil atau buka /admin] --> B{Sesi login & admin_users valid?}
    B -- Belum login --> C[Redirect ke /admin/login]
    C --> D{Pilih tab di /admin/login}
    D -- Masuk --> E[Sign in via Supabase Auth]
    D -- Daftar Akun --> F[Sign up akun pelanggan role=customer]
    D -- Cek Pesanan --> G[Arahkan ke /pesanan/kode]
    E --> H[Kembali ke / atau akses /admin]
    F --> H
    B -- Login sebagai customer & buka /admin --> I[Tampilkan Akses Ditolak]
    B -- Login sebagai admin --> J[Muat orders & products + subscribe Realtime]
    J --> K{Event Realtime masuk?}
    K -- INSERT orders/items --> L[Sisipkan pesanan di baris teratas & perbarui grafik]
    K -- Ubah status pesanan --> M[Panggil RPC set_order_status]
    M -- Dibatalkan --> N[Kembalikan stok produk otomatis]
    K -- Ubah stok di tab Products --> O[Update public.products & sinkron ke storefront]
```

## 3. Alur Pikir Desain & Arsitektur

1. **Pemisahan hak akses di level database:** Alih-alih membuka `INSERT` langsung pada tabel `orders` untuk pengguna anonim, seluruh transaksi tamu masuk lewat satu pintu fungsi `place_order()`. Pendekatan ini mencegah manipulasi harga dari sisi browser sekaligus menjaga konsistensi stok melalui penguncian baris (`FOR UPDATE`) yang diurutkan berdasarkan `product_id` untuk menghindari deadlock.
2. **Keamanan rute admin berlapis:** `src/proxy.ts` memeriksa sesi Supabase pada setiap permintaan ke `/admin`, Server Component `src/app/admin/page.tsx` memeriksa kembali keanggotaan `public.admin_users`, dan RLS PostgreSQL memblokir akses tabel `orders` maupun `set_order_status` dari non-admin.
3. **Sinkronisasi keranjang dan stok:** Keranjang disimpan di `localStorage` dengan `useSyncExternalStore` agar pilihan produk di landing page (`/`) tetap utuh saat berpindah ke `/katalog`, sementara perubahan stok dari transaksi atau tab `Products` admin langsung disiarkan ke storefront melalui Supabase Realtime.
