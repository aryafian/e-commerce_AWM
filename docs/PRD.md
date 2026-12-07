# Product Requirement Document (PRD)

**Nama Produk:** Kedai Seduh (Mini E-Commerce & Real-time Admin Dashboard)
**Konteks:** Proyek Tes Teknis PT Amarta Wiraguna Mandiri (AWM)
**Stack:** Next.js 16.5 (App Router, TypeScript, Tailwind CSS), Supabase (PostgreSQL, Auth, Realtime, RPC), Recharts, Vercel.

## 1. Latar Belakang & Tujuan

Banyak toko ritel skala kecil dan menengah membutuhkan jalur pemesanan online yang cepat tanpa memaksa pelanggan mendaftar akun. Pada saat yang sama, pengelola toko membutuhkan panel pemantauan pesanan yang langsung diperbarui ketika transaksi masuk agar pesanan bisa segera diproses dan stok tetap akurat.

Kedai Seduh dibangun untuk memenuhi kebutuhan tersebut dalam satu aplikasi web responsif:
1. **Storefront Guest Checkout:** Pelanggan dapat memilih satu atau beberapa produk, menentukan jumlah, mengisi data pengiriman, dan langsung mengirim pesanan tanpa login.
2. **Opsional Akun Pelanggan & Lacak Pesanan:** Pelanggan tetap bisa membuat akun jika diinginkan lewat halaman login, atau langsung melacak status pesanan menggunakan kode struk pada halaman `/cek-pesanan`.
3. **Dashboard Admin Real-time:** Admin terautentikasi dapat memantau pesanan masuk secara langsung tanpa refresh halaman, melihat ringkasan penjualan serta grafik visual, memproses atau membatalkan pesanan, dan mengelola stok produk secara langsung.

## 2. Target Pengguna

| Peran | Kebutuhan Utama | Akses |
|---|---|---|
| Pelanggan Tamu (Guest) | Menjelajahi katalog, memilih beberapa produk sekaligus, mengirim pesanan tanpa login, dan melacak status pesanan via kode struk. | `/`, `/katalog`, `/tentang`, `/cek-pesanan`, `/pesanan/[code]` |
| Pelanggan Terdaftar | Mendaftar dan masuk menggunakan akun email/kata sandi. | `/admin/login` (tab Daftar Akun / Masuk), lalu diarahkan ke `/` |
| Admin / Pemilik Toko | Melihat pesanan baru secara real-time, mengubah status pesanan, memantau omzet serta produk terlaris, dan mengatur stok/status aktif produk. | `/admin` (terproteksi oleh `proxy.ts`, `AdminLoader`, dan RLS) |

## 3. Ruang Lingkup Fitur

### 3.1. Halaman Utama (`/`)
- Persistent sticky headbar dengan navigasi `Katalog`, `Tentang`, `Cek Pesanan`, tombol transparan `Pesan` (berubah menjadi ikon keranjang + jumlah item saat ada produk dipilih), ikon profil untuk login, dan menu hamburger pada layar ponsel.
- Hero editorial dengan 3 slide foto kopi yang berganti otomatis beserta indikator slide.
- Bagian cerita singkat (*Kopi Nusantara. Seduh Setiap Hari.*) dengan metrik katalog nyata dari database (`Produk aktif`, `Kategori seduh`, `Total unit stok`).
- Bagian *Koleksi Terbaru* menampilkan 4 produk unggulan dengan efek sorot gradien coklat saat di-hover/dipilih serta tombol `Lihat Semua Produk`.
- Banner editorial penutup (*aroma yang membentuk ruang*) dan footer informasi lengkap.

### 3.2. Katalog Lengkap & Guest Checkout (`/katalog`)
- Menampilkan seluruh produk aktif dengan filter kategori (`Semua`, `Biji Kopi`, `Drip Bag`, `Alat Seduh`) dan kotak pencarian yang sejajar horizontal.
- Keranjang tersinkronisasi lintas halaman melalui `localStorage` (`src/lib/cart-storage.ts`), mendukung pemilihan multi-produk dengan kontrol `-` / `+` dan batas stok otomatis.
- Formulir Guest Checkout (Nama Pemesan, Nomor WhatsApp/HP, Alamat Pengiriman, dan Catatan opsional) baik di halaman maupun lewat modal keranjang cepat.
- Validasi sisi klien dan server melalui fungsi PostgreSQL `place_order` yang mengunci baris produk (`FOR UPDATE`) agar stok tidak dapat terjual ganda.

### 3.3. Halaman Informasi & Pelacakan (`/tentang`, `/cek-pesanan`, `/pesanan/[code]`)
- `/tentang`: Profil Kedai Seduh dan ringkasan 3 langkah pemesanan tanpa login.
- `/cek-pesanan`: Halaman khusus untuk memasukkan kode struk pesanan (`KS-YYMMDD-XXXXXXXX`).
- `/pesanan/[code]`: Menampilkan rincian struk, status terkini (`Baru`, `Diproses`, `Selesai`, `Dibatalkan`), nomor HP dan sebagian alamat yang disamarkan demi privasi, tombol salin kode, serta pembaruan status otomatis.

### 3.4. Autentikasi & Dashboard Admin (`/admin/login` dan `/admin`)
- `/admin/login`: Tampilan 2 kolom dengan tab `Masuk`, `Daftar Akun` (khusus akun pelanggan), dan `Cek Pesanan`, lengkap dengan ikon mata untuk melihat kata sandi.
- `/admin`: Sidebar putih (`Dashboard`, `Orders`, `Products`, `Analytics`, `Lihat Toko`, `Keluar Akun`), topbar sticky dengan indikator Supabase Realtime (`Live` / `Menghubungkan` / `Terputus`) serta filter rentang waktu (`7d`, `30d`, `90d`, `Semua`).
- Ringkasan statistik nyata (`Pesanan Perlu Diproses`, `Pendapatan Hari Ini`, `Total Pendapatan`), grafik omzet harian & 5 produk terlaris (Recharts), tabel transaksi responsif dengan konfirmasi pembatalan pesanan, dan panel pengelolaan stok & visibilitas produk.

## 4. Keamanan Data

- Harga produk dan total pembayaran selalu dihitung di database oleh `place_order()`, tidak pernah dipercaya dari klien.
- Row Level Security (RLS) aktif pada seluruh tabel: pengunjung anonim hanya membaca produk aktif, sedangkan `orders`, `order_items`, dan `admin_users` hanya dapat diakses admin terdaftar melalui `public.is_admin()`.
- Pendaftaran akun pelanggan tidak dapat mempromosikan diri menjadi admin karena `INSERT` pada `public.admin_users` dicabut dari peran `anon` dan `authenticated`.
