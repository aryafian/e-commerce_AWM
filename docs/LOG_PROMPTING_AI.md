# Log Prompting AI & Arsitektur Pengerjaan

**Proyek:** Kedai Seduh (Mini E-Commerce Guest Checkout & Real-time Admin Dashboard)
**AI Coding Tool:** Antigravity
**Repositori:** `https://github.com/aryafian/e-commerce_AWM`

Dokumen ini merangkum alur *prompting* berbasis arsitektur, keputusan desain sistem, audit keamanan, serta verifikasi build yang dijalankan selama pengembangan aplikasi menggunakan Next.js 16.5 (App Router, `cacheComponents`), TypeScript, Tailwind CSS v4, dan Supabase (PostgreSQL, Auth, Realtime, RPC).

---

## 1. Pendekatan & Strategi Prompting

Pengembangan dilakukan secara **inkremental dan terverifikasi** dengan empat prinsip utama:
1. **Contract-First & Security-First:** Mendefinisikan skema relasional, Row Level Security (RLS), dan fungsi RPC PostgreSQL sebelum menulis komponen UI agar batas kepercayaan (*trust boundary*) antara klien anonim dan admin jelas sejak awal.
2. **Version-Matched Grounding:** Menyesuaikan implementasi dengan konvensi Next.js 16.5 (`src/proxy.ts` menggantikan `middleware.ts`, `cookies()` dan `params` asinkron, serta `await connection()` pada boundary `<Suspense>` untuk `cacheComponents`).
3. **Iterative Audit & Hardening:** Setiap perubahan fungsional diikuti audit kode statis (`npm run lint`), kompilasi produksi (`npm run build`), serta telaah kerentanan (race condition, IDOR, privilege escalation, CSV formula injection).
4. **Atomic Commit Traceability:** Setiap tahap arsitektur, perbaikan bug, dan iterasi UI dipisahkan dalam commit Git tersendiri untuk memudahkan *debugging* dan *code review*.

---

## 2. Ringkasan Keputusan Arsitektur Hasil Prompting

| Lapisan | Keputusan Teknis | Alasan Arsitektural |
|---|---|---|
| **Database & Checkout** | RPC `place_order()` (`SECURITY DEFINER`) dengan `ORDER BY p.id FOR UPDATE OF p` | Menghitung total harga 100% di sisi server, mencegah *overselling* akibat *race condition*, dan mencegah *deadlock* saat dua pembeli memilih produk yang sama dalam urutan berbeda. |
| **Privasi Struk Publik** | RPC `get_order_by_code()` dengan kode 32-bit hex (`KS-YYMMDD-XXXXXXXX`) dan *regex masking* | Pengunjung dapat melacak pesanan tanpa login tanpa membuka akses `SELECT` langsung ke tabel `public.orders`, sambil menyamarkan nomor HP dan sebagian alamat pengiriman. |
| **Keamanan Panel Admin** | Proteksi 3 lapis: `src/proxy.ts` + Server Component `AdminLoader` (`admin_users`) + RLS `public.is_admin()` | Mencegah *auth bypass* maupun *privilege escalation*; pendaftaran akun pelanggan (`role: 'customer'`) tidak memiliki hak `INSERT` ke `public.admin_users`. |
| **Rendering Next.js 16** | `<Suspense>` + `await connection()` + `serverNowIso` prop | Memenuhi aturan `cacheComponents: true` (Partial Prerendering) agar data dinamis & waktu server di-stream pada *request-time* tanpa memicu error `Blocking Route`. |
| **State Keranjang & Stok** | `localStorage` + `useSyncExternalStore` + Supabase Realtime (`postgres_changes`) | Menjaga konsistensi keranjang lintas rute (`/`, `/katalog`) tanpa *hydration mismatch*, sekaligus menyinkronkan perubahan stok dari admin atau transaksi lain secara langsung. |

---

## 3. Log Prompting & Alur Eksekusi Per Fase

### Fase 1: Perancangan Arsitektur, Skema Supabase, & Fondasi Full-Stack
- **Fokus Prompt:**
  > Menerjemahkan spesifikasi teknis (Guest Checkout multi-produk + Real-time Admin Dashboard) menjadi arsitektur Next.js 16 + Supabase yang responsif, aksesibel (WCAG AA), dan ter-commit per modul.
- **Eksekusi Teknis:**
  - Merancang skema PostgreSQL pada `supabase/migrations/20261207000000_init_schema.sql`: tabel `products`, `orders`, `order_items` (dengan *snapshot* harga & `subtotal` *generated column*), `admin_users`, trigger `touch_updated_at`, kebijakan RLS ketat, publikasi `supabase_realtime`, serta 3 RPC (`place_order`, `get_order_by_code`, `set_order_status` dengan pengembalian stok otomatis saat pembatalan).
  - Mengimplementasikan klien SSR/CSR Supabase (`@supabase/ssr`), proteksi rute di `src/proxy.ts`, storefront guest checkout, halaman struk `/pesanan/[code]`, serta dashboard admin dengan grafik Recharts.
  - Menyusun dokumentasi awal (`PRD.md`, `ERD.md`, `FLOWCHART.md`, `DEPLOY_VERCEL.md`).
- **Commit:** `2429727`, `e61c589`, `115fbf6`, `15d65c0`, `0fc13fd`, `a91b7bc`.

### Fase 2: Telaah Bug, Concurrency Audit, & Security Hardening
- **Fokus Prompt:**
  > *"Telaah kembali kesalahan, bug, dan validasi yang kurang; instalasi dan jalankan audit keamanan `/bug-bounty` pada Next.js app, `proxy.ts`, seluruh RPC (`place_order`, `get_order_by_code`, `set_order_status`), dan kebijakan RLS (auth bypass, IDOR, race condition, manipulasi harga, kebocoran PII)."*
- **Temuan & Perbaikan Arsitektural:**
  - **PostgreSQL `FOR UPDATE` Outer Join Bug:** Mengubah `LEFT JOIN ... FOR UPDATE OF p` di `place_order()` menjadi pengecekan `NOT EXISTS` diikuti `INNER JOIN ... FOR UPDATE OF p` (karena PostgreSQL menolak row-locking pada sisi nullable outer join). Mengganti `extensions.gen_random_bytes` dengan `gen_random_uuid()` bawaan PostgreSQL 13+.
  - **Validasi Input & Konsistensi Batas:** Menyelaraskan validasi panjang nama (2-80), nomor HP (`^\+?[0-9]{9,15}$`), alamat (10-300), dan catatan (maksimal 300) antara frontend dan RPC.
  - **CSV Formula Injection & PII Masking:** Menambahkan *formula-prefix neutralization* pada ekspor CSV admin, meningkatkan entropi kode pesanan menjadi 8 hex (`KS-YYMMDD-XXXXXXXX`), dan menyamarkan sebagian alamat pada respons `get_order_by_code()`.
- **Commit:** `da35de0`, `2f257d4`.

### Fase 3: Integrasi Supabase Live & Penyesuaian Next.js 16 `cacheComponents`
- **Fokus Prompt:**
  > *"Integrasi environment Supabase (`.env.local`), inisialisasi akun admin di `admin_users`, serta perbaikan error runtime `Blocking Route: Date.now() while prerendering` pada Next.js 16.5 Turbopack."*
- **Eksekusi Teknis:**
  - Menambahkan `await connection()` dari `next/server` di dalam async server loader (`/`, `/katalog`, `/pesanan/[code]`, `/admin`) sebelum inisialisasi Supabase client dan pembacaan waktu server.
  - Meneruskan `serverNowIso` sebagai prop dari Server Component ke `AdminDashboardClient` untuk menjamin determinisme SSR dan hidrasi.
- **Commit:** `9606a72`.

### Fase 4: Arsitektur Multi-Halaman, Sistem Desain Editorial, & Motion
- **Fokus Prompt:**
  > *"Menerapkan sistem desain editorial (tipografi hybrid `Pinyon Script` + `Plus Jakarta Sans`, hero 3-slide, efek sorot kartu produk, halaman login 2-kolom dengan registrasi customer, panel admin dengan sidebar & manajemen stok), memisahkan rute `/katalog`, `/tentang`, dan `/cek-pesanan`, serta memastikan sticky headbar dan motion berjalan mulus di desktop maupun mobile."*
- **Eksekusi Teknis:**
  - Memecah storefront menjadi rute terpisah (`/`, `/katalog`, `/tentang`, `/cek-pesanan`) dengan sinkronisasi keranjang lintas halaman melalui `src/lib/cart-storage.ts` (`useSyncExternalStore`).
  - Memperbaiki kegagalan `position: fixed` / `sticky` pada headbar dengan menghapus properti `transform` dari animasi `page-enter` di `template.tsx` / `globals.css` agar tidak membentuk *containing block* baru.
  - Mengimplementasikan animasi *scroll-reveal* satu kali (`Reveal.tsx` berbasis `IntersectionObserver` + `prefers-reduced-motion: reduce`).
  - Memverifikasi rasio kontras seluruh palet warna terhadap standar WCAG AA (`contrast-check.py`).
- **Commit:** `42db4bd`, `1a1b272`, `b6c0642`, `fb393ad`, `3c7c0d9`, `f5ad737`, `b1a6439`, `ba3e456`, `1ea7ff5`, `ea16401`, `84b28d5`, `499a4df`, `89fe32f`, `b17fa6b`.

### Fase 5: Optimasi Memori/Komputasi, Kebersihan Kode, & Deployment
- **Fokus Prompt:**
  > *"Audit ulang efisiensi memori & komputasi, bersihkan komentar redundan (`/antislop-code`), pastikan keamanan pra-deploy Vercel, push ke repositori GitHub, dan lengkapi Submission Package."*
- **Eksekusi Teknis:**
  - Mengangkat `Intl.DateTimeFormat` menjadi *singleton* tingkat modul di `AdminDashboardClient.tsx` untuk menghindari alokasi berulang di dalam loop render.
  - Menambahkan `highlightTimerRef` dengan pembersihan saat unmount dan guard `if (document.hidden) return;` pada polling `OrderReceiptClient.tsx` untuk menghemat request jaringan di background.
  - Membersihkan komentar kode redundan tanpa mengubah perilaku runtime, memverifikasi `.env.local` tidak ter-track Git, lalu push branch `main` ke GitHub dan menyusun dokumentasi pengguna beserta *screenshot* aplikasi berjalan.
- **Commit:** `4d57f2c` dan commit dokumentasi akhir.

---

## 4. Ringkasan Verifikasi Build & Keamanan Akhir

- **Static Analysis (`npm run lint`):** 0 error.
- **Production Build (`npm run build`):** Seluruh 10 rute App Router (`/`, `/katalog`, `/tentang`, `/cek-pesanan`, `/pesanan/[code]`, `/admin`, `/admin/login`, `/_not-found`) terkompilasi bersih dengan `Proxy (Middleware)` aktif.
- **Secret Hygiene:** `git ls-files ".env*"` hanya mencatat `.env.example`; tidak ada kredensial sensitif maupun `SUPABASE_SERVICE_ROLE_KEY` di repositori atau bundel klien.
