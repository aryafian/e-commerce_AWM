# Log Prompting AI & Alur Pengerjaan

**Proyek:** Kedai Seduh (Mini E-Commerce Guest Checkout & Real-time Admin Dashboard)
**Tech Stack:** Next.js 16.5 (App Router, TypeScript, Tailwind CSS v4), Supabase (PostgreSQL, Auth, Realtime), Recharts

Dokumen ini mencatat prompt teknis yang digunakan selama pengembangan aplikasi beserta keputusan arsitektur di setiap tahap.

---

## 1. Perancangan Skema Database, RLS, & Transaksi Atomik

**Prompt:**
> Rancang skema PostgreSQL di Supabase untuk aplikasi mini e-commerce guest checkout dan dashboard admin real-time.
> - Tabel: `products`, `orders`, `order_items` (simpan snapshot `product_name`, `unit_price`, dan generated column `subtotal`), serta `admin_users` yang terhubung ke `auth.users`.
> - Aktifkan Row Level Security (RLS) di semua tabel. Pengunjung anonim hanya boleh membaca produk aktif (`is_active = true`), sementara `orders` dan `order_items` hanya boleh dibaca admin melalui fungsi `public.is_admin()`.
> - Jangan izinkan `INSERT` langsung dari klien ke `orders`. Buat fungsi RPC `place_order()` dengan `SECURITY DEFINER` yang menghitung total harga langsung dari `public.products.price`, mengunci baris produk secara terurut (`ORDER BY p.id FOR UPDATE OF p`) untuk mencegah race condition stok dan deadlock, lalu membuat kode pesanan unik.
> - Buat RPC `get_order_by_code()` untuk pelacakan struk tanpa login dengan menyamarkan nomor HP dan sebagian alamat, serta `set_order_status()` yang mengembalikan stok produk otomatis jika pesanan dibatalkan.
> - Aktifkan publikasi `supabase_realtime` untuk tabel `orders`, `order_items`, dan `products`.

**Alur Pengerjaan:**
- Menulis migrasi SQL di `supabase/migrations/20261207000000_init_schema.sql` dan data katalog awal di `supabase/seed.sql`.
- Menjalankan transaksi pemesanan dan perubahan status lewat RPC di sisi database sehingga manipulasi harga maupun overselling stok tertahan langsung di PostgreSQL.

---

## 2. Arsitektur Next.js 16 App Router, Proteksi Rute, & Storefront

**Prompt:**
> Bangun aplikasi Next.js 16 dengan struktur rute App Router berikut:
> - Gunakan `src/proxy.ts` (konvensi Next.js 16) untuk me-refresh sesi Supabase Auth dan mengalihkan akses ke `/admin` yang belum login ke `/admin/login`. Tambahkan verifikasi lapis kedua di Server Component `src/app/admin/page.tsx` terhadap tabel `public.admin_users`.
> - Terapkan `await connection()` dari `next/server` di dalam async Server Component di bawah boundary `<Suspense>` agar kompatibel dengan `cacheComponents: true` (Partial Prerendering) tanpa error prerender `Date.now()`.
> - Bangun alur guest checkout multi-produk pada `/` dan `/katalog` dengan kontrol kuantitas (`-` / `+`) yang dibatasi oleh stok database, validasi input klien (nama 2-80 karakter, nomor HP 9-15 digit, alamat 10-300 karakter), serta halaman struk `/pesanan/[code]` dengan pembaruan status otomatis.

**Alur Pengerjaan:**
- Mengimplementasikan `src/lib/supabase/server.ts` (`await cookies()`), `src/lib/supabase/client.ts`, `src/proxy.ts`, serta halaman `/`, `/katalog`, `/tentang`, `/cek-pesanan`, `/pesanan/[code]`, `/admin/login`, dan `/admin`.
- Menghubungkan komponen katalog dengan listener `postgres_changes` pada tabel `products` agar perubahan stok langsung terlihat di browser pembeli.

---

## 3. Dashboard Admin Real-time & Manajemen Stok

**Prompt:**
> Bangun panel admin di `/admin` dengan tata letak sidebar tetap di desktop dan drawer pada mobile:
> - Sediakan navigasi `Dashboard`, `Orders`, `Products`, dan `Analytics`, serta filter rentang waktu (`7d`, `30d`, `90d`, `Semua`).
> - Langgani event `INSERT` dan `UPDATE` pada tabel `orders`, `order_items`, dan `products` lewat Supabase Realtime. Saat pesanan baru masuk, sisipkan ke baris teratas tabel dengan highlight sementara tanpa reload halaman.
> - Hitung metrik ringkasan (pesanan aktif, omzet hari ini, total omzet periode) dan render grafik omzet harian serta 5 produk terlaris menggunakan Recharts.
> - Pada aksi pembatalan pesanan, tambahkan konfirmasi dua langkah inline sebelum memanggil `set_order_status('dibatalkan')`. Di tab `Products`, sediakan kontrol stok `-` / `+` dan toggle visibilitas produk.

**Alur Pengerjaan:**
- Membangun `src/components/AdminDashboardClient.tsx` yang memuat data awal dari Server Component (`src/app/admin/page.tsx`) beserta prop `serverNowIso` agar perhitungan tanggal konsisten antara SSR dan klien.
- Menyertakan indikator status koneksi Realtime (`Live`, `Menghubungkan`, `Terputus`) pada topbar.

---

## 4. Arsitektur Multi-Halaman, State Keranjang, & Desain Sistem

**Prompt:**
> Pisahkan halaman toko menjadi rute khusus `/katalog`, `/tentang`, `/cek-pesanan`, dan buat halaman akses `/admin/login` dengan 3 tab (`Masuk`, `Daftar Akun` untuk registrasi akun pelanggan, dan `Cek Pesanan`):
> - Pertahankan state keranjang saat pengguna berpindah antara `/` dan `/katalog` menggunakan `localStorage` dan `useSyncExternalStore` agar bebas hydration mismatch.
> - Gunakan sistem desain warm espresso-amber (`#1A1411`, `#6B5443 -> #4E3C2F`, `#F4EFEA`, `#F7F5F2`) dengan verifikasi kontras WCAG AA minimal 4.5:1 untuk teks.
> - Terapkan persistent sticky headbar yang selalu menempel saat di-scroll dengan memastikan tidak ada properti CSS `transform` permanen pada ancestor-nya. Pada mobile, gunakan menu hamburger dan ikon silang serta tombol dengan target sentuh minimal 40-44px.

**Alur Pengerjaan:**
- Membuat `src/lib/cart-storage.ts` berbasis `useSyncExternalStore` untuk sinkronisasi keranjang lintas rute dan lintas komponen (`StoreHeader` dan `StorefrontClient`).
- Menghapus `transform` dari animasi transisi rute `.page-enter` di `src/app/globals.css` agar `fixed` dan `sticky` header tetap menempel ke viewport.
- Mengimplementasikan `Reveal.tsx` (`IntersectionObserver` satu kali) dan `hero-rise` dengan `@media (prefers-reduced-motion: reduce)`.

---

## 5. Audit Keamanan, Optimasi Memori, & Verifikasi Pra-Deploy

**Prompt:**
> Lakukan audit menyeluruh pada skema SQL dan kode TypeScript/React sebelum rilis produksi:
> - Periksa potensi SQL/PostgreSQL runtime bug pada `place_order()`, pastikan tidak ada row-locking pada outer join, dan verifikasi proteksi privilege escalation pada registrasi customer.
> - Hilangkan alokasi berulang di dalam loop render (angkat `Intl.DateTimeFormat` menjadi singleton modul), bersihkan `setTimeout` di `useEffect` saat unmount, dan hentikan request polling pada `/pesanan/[code]` ketika tab browser tidak aktif (`document.hidden`).
> - Jalankan `npm run lint` dan `npm run build` untuk memastikan seluruh rute App Router terkompilasi tanpa error.

**Alur Pengerjaan:**
- Memperbaiki query `FOR UPDATE OF p` di `place_order()` menggunakan `INNER JOIN` setelah validasi `NOT EXISTS`, menyamarkan sebagian alamat pada `get_order_by_code()`, serta mengoptimalkan formatter tanggal, cleanup timer, dan polling tab tersembunyi.
- Memverifikasi hasil akhir dengan `npm run lint` (0 error) dan `npm run build` (10/10 rute lulus).
