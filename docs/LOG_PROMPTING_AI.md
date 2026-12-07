# Log Prompting AI & Alur Pengerjaan

Dokumen ini mencatat seluruh rangkaian prompt yang digunakan bersama **Antigravity (AI Coding Tool)** selama membangun aplikasi **Kedai Seduh (Mini E-Commerce & Real-time Dashboard)** beserta alur pengerjaan dan commit Git pada setiap tahapnya.

---

## Ringkasan Alur Pengerjaan

1. **Inisialisasi, Perancangan Skema, & Implementasi Fitur Inti** (`2429727` s.d. `a91b7bc`)
2. **Audit Bug, Keamanan, & Kompatibilitas Next.js 16** (`da35de0` s.d. `9606a72`)
3. **Iterasi UI/UX, Halaman Terpisah, Aset Foto, & Motion** (`42db4bd` s.d. `b17fa6b`)
4. **Optimasi Performa, Kebersihan Kode, & Push ke GitHub** (`4d57f2c`)
5. **Penyusunan Submission Package & Pengambilan Screenshot**

---

## Catatan Prompt & Eksekusi Per Tahap

### Tahap 1: Inisialisasi Proyek, Skema Supabase, Guest Checkout, & Admin Dashboard
- **Prompt:**
  > `/antislop /antislop-ui /antislop-code /antislop-human /antislop-copywriting /antislop-layoutmobile bisa kamu eksekusi tugas dari gambar berikut? jangan lupa untuk commit setiap perubahan pentingnya agar lebih mudah untuk debugging atau maintenance nya` *(melampirkan dokumen spesifikasi tes teknis AWM)*
- **Alur Pengerjaan:**
  - Mengklarifikasi mode antislop (`during`), arah desain (`DESIGN.md`), setup Supabase/Vercel, dan tema toko demo (`Kedai Seduh`).
  - Memeriksa versi Next.js terpasang (`16.5.0`) dan membaca dokumentasi internal (`cacheComponents`, `proxy.ts`).
  - Membuat skema database PostgreSQL, RLS, publikasi Realtime, serta fungsi RPC `place_order`, `get_order_by_code`, dan `set_order_status` (`supabase/migrations/20261207000000_init_schema.sql`), beserta 9 produk awal (`supabase/seed.sql`).
  - Membangun storefront guest checkout multi-produk, halaman struk `/pesanan/[code]`, proteksi rute `src/proxy.ts`, login `/admin/login`, dan dashboard real-time `/admin` dengan grafik Recharts.
  - Menyusun dokumen awal `PRD.md`, `ERD.md`, `FLOWCHART.md`, dan `DEPLOY_VERCEL.md`.
- **Commit:** `2429727`, `e61c589`, `115fbf6`, `15d65c0`, `0fc13fd`, `a91b7bc`.

### Tahap 2: Telaah Bug, Validasi, & Audit Keamanan
- **Prompt:**
  > `bisa kamu telaah lagi apakah ada kesalahan, bug atau error dan validasi yang kurang?`
- **Alur Pengerjaan:**
  - Menemukan dan memperbaiki bug PostgreSQL `FOR UPDATE` pada sisi nullable `LEFT JOIN` di `place_order` (diganti cek `NOT EXISTS` + `INNER JOIN ... FOR UPDATE OF p`), mengganti `gen_random_bytes` dengan `gen_random_uuid()`, menambah batas panjang input alamat/catatan, konfirmasi pembatalan pesanan di admin, dan stabilitas polling struk.
- **Commit:** `da35de0`.

- **Prompt:**
  > `https://github.com/awarexone/Agentic-Bug-Hunter bisa anda install saja skill ini agar bisa saya gunakan untuk mengecek bug pada projek saya ini?`
  > `cara menggunakannya gimana?`
  > `/bug-bounty ini adalah repositori proyek saya sendiri (authorized scope). Tolong audit keamanan Next.js app, proxy.ts, RPC place_order, get_order_by_code, set_order_status, dan kebijakan RLS di supabase/migrations. Fokus pada auth bypass, IDOR, race condition stok, manipulasi harga, dan kebocoran data pelanggan.`
- **Alur Pengerjaan:**
  - Menginstall skill `agentic-bug-hunter` (`/bug-bounty`) secara global lalu menjalankan audit keamanan pada source code.
  - Menutup celah CSV Formula Injection pada ekspor transaksi admin, memperpanjang entropi kode pesanan menjadi 8 karakter hex, serta menyamarkan sebagian alamat pada respons publik `get_order_by_code`.
- **Commit:** `2f257d4`.

### Tahap 3: Koneksi Supabase & Perbaikan Next.js 16 `cacheComponents`
- **Prompt:**
  > `koneksi ke supabase gimana?`
  > `SUPABASE_SERVICE_ROLE_KEY diisi apa?`
  > `ada issue. saat mencoba masuk ke halaman admin juga gagal` *(melampirkan screenshot error `Blocking Route: Date.now() while prerendering`)*
- **Alur Pengerjaan:**
  - Memberi panduan pengisian `.env.local` dan eksekusi SQL migrasi + seed + pembuatan user admin di Supabase Dashboard.
  - Memperbaiki error `Blocking Route: Date.now() while prerendering` dengan memanggil `await connection()` dari `next/server` di dalam async loader di bawah `<Suspense>` serta meneruskan `serverNowIso` dari server ke `AdminDashboardClient`.
- **Commit:** `9606a72`.

### Tahap 4: Penerapan Desain Editorial, Aset Foto, & Motion
- **Prompt:**
  > `/antislop bisa kamu terapkan 100% design yang ada di gambar ini? tidak perlu takut menerapkan sama persis karena itu buatan saya sendiri. untuk gambar kopinya tolong generate juga ya`
- **Alur Pengerjaan:**
  - Menerapkan tata letak editorial warm amber-espresso dengan font hybrid `Pinyon Script` + `Plus Jakarta Sans`, hero full-bleed, editorial split story, grid 4 kolom produk, dan banner gelap penutup.
  - Karena layanan image generator mengembalikan `HTTP 503 UNAVAILABLE`, foto kopi dan alat seduh berlisensi bebas diunduh ke `public/images/` dari Wikimedia Commons.
- **Commit:** `42db4bd`.

- **Prompt:**
  > `bisa kamu tambahkan motion ketika baru membuka web, ganti halaman hingga scrollnya? dan untuk headbar selalu muncul di setiap halaman bahkan ketika di scroll`
- **Alur Pengerjaan:**
  - Menambahkan animasi `hero-rise` saat halaman dibuka, `src/app/template.tsx` (`page-enter`) untuk transisi antar halaman, komponen `Reveal.tsx` (`IntersectionObserver`) untuk scroll-reveal dengan dukungan `prefers-reduced-motion`, dan headbar sticky/fixed.
- **Commit:** `1a1b272`.

### Tahap 5: Redesign Panel Admin, Pemisahan Halaman, & Penyempurnaan UI/Mobile
- **Prompt:**
  > `terapkan design gambar ini untuk halaman admin`
  > `/antislop buatkan halaman sendiri untuk katalog dan tentang nya. yang ada di halaman landing page itu cukup tampilkan produk 4 saja, lalu fitur search koleksi itu diganti tombol "lihat selengkapnya" yang nanti jika di klik akan masuk ke halaman katalog dengan semua produk lengkapnya. halaman admin untuk warna temanya harusnya sama dengan warna tema di landing pagenya`
- **Alur Pengerjaan:**
  - Membangun ulang layout admin dengan sidebar putih (`Dashboard`, `Orders`, `Products`, `Analytics`), segmented period filter (`7d | 30d | 90d | Semua`), manajemen stok langsung di tab `Products`, serta menyelaraskan warna aksen admin ke tema hangat landing page (`#9A4D18`, `#F7F5F2`).
  - Memisahkan halaman `/katalog` dan `/tentang` serta menyinkronkan keranjang lintas halaman via `src/lib/cart-storage.ts`.
- **Commit:** `b6c0642`, `fb393ad`.

- **Prompt:**
  > `- hilangkan "ringkasan pesanan" di halaman landing page`
  > `- header masih belum mengikuti ketika di scroll`
  > `- di sebelah kanan tombol pesan (di header), tambahkan foto profil akun yang nantinya dapat digunakan untuk login user/admin`
  > `- jika posisi sudah ada keranjang, tolong untuk tombolnya cukup logo keranjang saja, tidak perlu ada tulisan`
  > `- tombol pesan dan keranjangnya dibuat transparan`
  > `- hilangkan tombol "lihat selengkapnya" di section koleksi terbaru`
  > `- hilangkan tombol "buka katalog lengkap" pada section aroma yang membentuk ruang`
  > `- foto paling atas di halaman utama minimal 3 slide foto dan berubah-ubah`
  > `- tambahkan halaman sendiri untuk cek pesanan`
- **Alur Pengerjaan:**
  - Memperbaiki akar masalah fixed/sticky header (menghapus `transform` pada `.page-enter` di `globals.css` yang menahan containing block), menambah 3 slide foto hero otomatis, tombol transparan pesan/ikon keranjang + ikon profil akun, menghapus section checkout dari landing page, dan membuat halaman `/cek-pesanan`.
- **Commit:** `3c7c0d9`.

- **Prompt:**
  > `/antislop buatkan halaman loginnya seperti gambar ini`
  > `- ubah warna background untuk halaman katalog, tentang, dan cek pesanan? karena kalau putih kesannya tidak elegan`
  > `- tambahkan footer di halaman landing pagenya seperti gambar`
  > `footer kurang besar ukuran kotaknya. perbaiki agar menyisakan ruang kecil saja di antara kotak dengan batas web. hilangkan juga tombol pesan sekarang di footernya`
  > `pada halaman katalog, menu pencarian harusnya tetap sejajar horizontal dengan tombol lainnya. itu yang dinamakan design yang rapi. untuk produk juga bisa kamu terapkan focus sehingga saat cursor mengarah ke produk, akan berubah warna jadi coklat seperi gambar itu`
  > `pada halaman login, tombol "pesan tanpa akun" ganti menjadi tombol daftar akun. daftar akun itu nanti untuk akun customer`
- **Alur Pengerjaan:**
  - Mendesain ulang `/admin/login` menjadi kartu 2 kolom dengan tab `Masuk | Daftar Akun | Cek Pesanan` dan slider foto kopi; memberi latar `#F4EFEA` pada halaman dalam; menambah `SiteFooter.tsx`; menyejajarkan toolbar `/katalog`; menambah efek hover/focus coklat gradien pada kartu produk; serta mengaktifkan pendaftaran akun pelanggan.
- **Commit:** `f5ad737`, `b1a6439`, `ba3e456`, `1ea7ff5`, `ea16401`.

- **Prompt:**
  > `- hilangkan tanda panah dan taruh tulisan tombolnya di tengah-tengah`
  > `- untuk lihat password di halaman login dan register, ganti tombol lohat dengan icon mata`
  > `- perbaiki responsive dan kerapiannya pada mobile. sudah saya coba buka tadi dan hasilnya sangat berantakan. perbaiki`
  > `- ketika login menggunakan admin maupun customer dan klik masuk, harusnya langsung kembali ke halaman utama`
  > `- hilangkan menu "cari" dan "eksport csv" di header halaman admin dan sidebar`
  > `- ubah tombol yang awalnya bertuliskan "menu" jadi icon garis tumpuk tiga (hamburger) pada header halaman admin dan yang awalnya bertuliskan "tutup" jadi icon silang`
  > `tombol lihat semua produk di section "Kopi Nusantara. Seduh Setiap Hari", pindahkan ke section "koleksi terbaru"`
  > `tombolnya kan warna hitam nih. bisa ga kamu ganti warna coklat mirip tema web ini? coklatnya seperti gambar`
- **Alur Pengerjaan:**
  - Menghapus tanda panah tombol, mengganti toggle password dengan ikon mata SVG, merombak responsif mobile (header compact + menu hamburger/silang), mengarahkan login ke `/`, membersihkan header admin, memindahkan tombol `Lihat Semua Produk` ke *Koleksi Terbaru*, serta mengganti seluruh tombol utama ke palet coklat hangat (`#6B5443 -> #4E3C2F`).
- **Commit:** `84b28d5`, `499a4df`, `89fe32f`, `b17fa6b`.

### Tahap 6: Optimasi Performa, Kebersihan Komentar, Push GitHub, & Dokumentasi Akhir
- **Prompt:**
  > `/bug-bounty /antislop-code oke sekarang tolong dicek apakah ada bug, error, atau code yang tidak efisien sehingga memakan banyak memori dan komputasi. pastikan semua aman dan siap saya deploy ke vercel`
  > `https://github.com/aryafian/e-commerce_AWM.git ini repository saya`
  > `oke sekarang tinggal mengerjakan ini` *(melampirkan checklist Submission Package)*
- **Alur Pengerjaan:**
  - Mengoptimalkan `Intl.DateTimeFormat` singleton di admin, pembersihan timer highlight, pencegahan polling saat tab tersembunyi, dan pembersihan komentar redundan.
  - Melakukan `git push -u origin main` ke GitHub.
  - Menyinkronkan `PRD.md`, `ERD.md`, `FLOWCHART.md`, menulis `LOG_PROMPTING_AI.md`, mengambil screenshot tampilan aplikasi berjalan (desktop & mobile), dan menyusun `USER_DOCUMENTATION.md`.
- **Commit:** `4d57f2c` dan commit dokumentasi akhir.
