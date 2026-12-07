# Product Requirement Document (PRD)

**Nama Produk:** Kedai Seduh (Mini E-Commerce & Real-time Admin Dashboard)
**Konteks:** Proyek Tes Teknis PT Amarta Wiraguna Mandiri (AWM)
**Stack:** Next.js 16 (App Router, TypeScript, Tailwind CSS), Supabase (PostgreSQL, Auth, Realtime, RPC), Recharts, Vercel.

## 1. Latar Belakang & Tujuan

Banyak toko ritel skala kecil dan menengah membutuhkan jalur pemesanan online yang cepat tanpa memaksa pelanggan mendaftar akun. Pada saat yang sama, pengelola toko membutuhkan panel pemantauan pesanan yang langsung diperbarui ketika transaksi masuk agar pesanan bisa segera diproses dan stok tetap akurat.

Kedai Seduh dibangun untuk memenuhi dua kebutuhan tersebut dalam satu aplikasi web responsif:
1. **Storefront Guest Checkout:** Pelanggan dapat memilih satu atau lebih produk, menentukan jumlah, mengisi data pengiriman, dan langsung mengirim pesanan tanpa login.
2. **Dashboard Admin Real-time:** Admin yang terautentikasi dapat memantau pesanan masuk secara langsung tanpa refresh halaman, melihat ringkasan penjualan serta grafik visual, memproses atau membatalkan pesanan, dan mengekspor laporan transaksi ke CSV.

## 2. Target Pengguna

| Peran | Kebutuhan Utama | Akses |
|---|---|---|
| Pelanggan (Guest) | Memilih beberapa produk sekaligus, melihat total bayar, mengirim pesanan tanpa akun, dan melacak status pesanan melalui kode struk. | Halaman publik `/` dan `/pesanan/[code]` |
| Admin / Pemilik Toko | Melihat pesanan baru secara real-time, memverifikasi rincian item, mengubah status pesanan, dan memantau tren penjualan harian. | Halaman terproteksi `/admin` dan `/admin/login` |

## 3. Ruang Lingkup Fitur

### 3.1. Storefront & Guest Checkout (`/`)
- Katalog produk aktif dengan filter kategori (`Biji Kopi`, `Drip Bag`, `Alat Seduh`) dan pencarian berdasarkan nama, asal, atau deskripsi.
- Pemilihan multi-produk dalam satu keranjang transaksi dengan tombol tambah, kurang (`-` / `+`), dan hapus item.
- Validasi stok secara langsung terhadap stok database dan penguncian baris saat checkout melalui fungsi PostgreSQL `place_order` agar dua pembeli tidak dapat membeli melebihi sisa stok terakhir.
- Formulir pemesanan tamu: Nama Pemesan, Nomor WhatsApp/HP, Alamat Pengiriman, dan Catatan opsional.
- Tampilan responsif: panel checkout sticky di desktop (`lg`) dan bottom bar + dialog checkout yang dapat ditutup dengan tombol `Tutup` maupun tombol `Escape` pada ponsel dan tablet.
- Fitur `Cek Pesanan` di header untuk membuka halaman struk `/pesanan/[code]` berdasarkan kode pesanan (format `KS-YYMMDD-XXXXXX`).

### 3.2. Halaman Struk & Lacak Pesanan (`/pesanan/[code]`)
- Menampilkan kode pesanan, waktu pembuatan, status pesanan (`Baru`, `Diproses`, `Selesai`, `Dibatalkan`), rincian item, total bayar, dan nomor HP yang disamarkan demi privasi.
- Menyediakan tombol salin kode pesanan dan pembaruan status otomatis.

### 3.3. Autentikasi & Dashboard Admin (`/admin/login` dan `/admin`)
- Halaman login admin menggunakan Supabase Auth (`signInWithPassword`) serta verifikasi keanggotaan pada tabel `public.admin_users`.
- Proteksi rute di sisi server (`src/proxy.ts` dan `src/app/admin/page.tsx`) sehingga pengunjung tanpa sesi admin diarahkan ke `/admin/login`.
- Indikator status koneksi Supabase Realtime (`Menghubungkan`, `Live`, `Terputus`).
- Ringkasan statistik nyata: Pesanan Perlu Diproses, Pendapatan Hari Ini, dan Total Pendapatan Terkumpul.
- Grafik visual (Recharts): Omzet Harian 7 Hari Terakhir dan daftar 5 Produk Paling Banyak Dipesan.
- Tabel transaksi rinci (berubah menjadi daftar kartu pada layar kecil) dengan filter status, pencarian kode/nama, dan tombol aksi perubahan status (`Proses`, `Selesai`, `Batalkan`).
- Pembatalan pesanan melalui fungsi `set_order_status` secara otomatis mengembalikan stok produk ke katalog.
- Tombol `Ekspor CSV` untuk mengunduh daftar transaksi sesuai filter aktif.

## 4. Aturan Bisnis & Keamanan Data

- Harga produk tidak pernah diambil dari klien saat checkout; fungsi `place_order` membaca harga langsung dari tabel `public.products` di database.
- Snapshot nama dan harga satuan disimpan di `public.order_items` agar perubahan harga katalog di kemudian hari tidak mengubah nilai pesanan lama.
- Row Level Security (RLS) aktif di seluruh tabel: pengguna anonim hanya dapat membaca produk aktif serta memanggil RPC `place_order` dan `get_order_by_code`, sedangkan tabel `orders` dan `order_items` hanya dapat dibaca langsung oleh admin terdaftar.
