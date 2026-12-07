# Flowchart & Alur Pikir Sistem

Dokumen ini menjelaskan alur kerja utama pada aplikasi Kedai Seduh, baik dari sisi pelanggan tamu (Guest Checkout) maupun admin (Real-time Dashboard).

## 1. Alur Pemesanan Tanpa Login (Guest Checkout)

```mermaid
flowchart TD
    A[Pelanggan buka halaman utama /] --> B[Muat katalog produk aktif dari Supabase]
    B --> C[Filter kategori atau cari produk]
    C --> D[Pilih multi-produk dan atur kuantitas]
    D --> E[Isi form pemesan: Nama, HP, Alamat, Catatan]
    E --> F{Validasi form klien lolos?}
    F -- Tidak --> G[Tampilkan pesan error di bawah field]
    G --> E
    F -- Ya --> H[Panggil RPC place_order di Supabase]
    H --> I{Kunci baris produk & cek stok di DB}
    I -- Stok kurang / tidak aktif --> J[Kembalikan error STOK_KURANG & refresh katalog]
    J --> D
    I -- Stok cukup --> K[Buat baris orders + order_items & kurangi stok]
    K --> L[Kembalikan kode pesanan KS-YYMMDD-XXXXXX]
    L --> M[Arahkan ke halaman struk /pesanan/kode]
```

## 2. Alur Pemantauan & Pemrosesan Admin Real-time

```mermaid
flowchart TD
    A[Admin buka /admin] --> B{Sesi login & admin_users valid?}
    B -- Tidak --> C[Redirect ke /admin/login]
    C --> D[Login dengan email & kata sandi]
    D --> B
    B -- Ya --> E[Muat daftar pesanan & tampilkan summary + grafik]
    E --> F[Buka langganan Supabase Realtime pada orders & order_items]
    F --> G{Ada event INSERT pesanan baru?}
    G -- Ya --> H[Ambil rincian order_items & sisipkan di baris teratas dengan highlight]
    H --> I[Perbarui ringkasan statistik & grafik otomatis]
    G -- Tidak --> J[Admin pilih aksi status pesanan]
    J --> K{Transisi status valid?}
    K -- Baru ke Diproses --> L[Panggil RPC set_order_status]
    K -- Diproses ke Selesai --> L
    K -- Baru/Diproses ke Dibatalkan --> M[Panggil RPC set_order_status & kembalikan stok produk]
    L --> N[Perbarui tabel & status struk pelanggan]
    M --> N
```

## 3. Alur Pikir Desain & Arsitektur

1. **Pemisahan hak akses di level database:** Alih-alih membuka `INSERT` langsung pada tabel `orders` untuk pengguna anonim, seluruh transaksi tamu masuk lewat satu pintu fungsi `place_order()`. Pendekatan ini mencegah manipulasi harga dari sisi browser sekaligus menjaga konsistensi stok melalui penguncian baris (`FOR UPDATE`).
2. **Keamanan rute admin berlapis:** `src/proxy.ts` memeriksa sesi Supabase di tepi permintaan, sementara Server Component di `src/app/admin/page.tsx` memeriksa kembali keanggotaan `public.admin_users` sebelum mengambil data transaksi.
3. **Pembaruan stok dua arah:** Saat pesanan masuk, stok berkurang otomatis; saat admin membatalkan pesanan melalui `set_order_status`, stok dikembalikan ke `public.products` dan disiarkan ulang lewat Supabase Realtime.
