# Panduan Setup Supabase & Deploy ke Vercel

Panduan ini menyiapkan backend Supabase (migrasi, seed produk, akun admin) dan men-deploy aplikasi Next.js ke Vercel.

## 1. Siapkan Project Supabase

1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka menu **SQL Editor**, lalu jalankan isi file `supabase/migrations/20261207000000_init_schema.sql` untuk membuat tabel, indeks, RLS, fungsi RPC, dan publikasi Realtime.
3. Masih di **SQL Editor**, jalankan isi file `supabase/seed.sql` untuk mengisi 9 produk awal katalog demo Kedai Seduh.
4. Buat akun admin di menu **Authentication -> Users -> Add user** (misal `admin@kedaiseduh.id`), lalu salin UUID user tersebut dan jalankan query berikut di **SQL Editor**:
   ```sql
   insert into public.admin_users (user_id)
   values ('PASTE-UUID-USER-ADMIN-DI-SINI');
   ```

## 2. Konfigurasi Lokal (`.env.local`)

1. Salin `.env.example` menjadi `.env.local`.
2. Buka **Project Settings -> API** di Supabase Dashboard, lalu isi:
   - `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (anon public key)
   - `SUPABASE_SERVICE_ROLE_KEY` (opsional untuk script CLI lokal, jangan pernah dibagikan ke browser)
3. Jalankan aplikasi secara lokal:
   ```bash
   npm install
   npm run dev
   ```

## 3. Deploy ke Vercel

1. Push repository Git ini ke GitHub/GitLab/Bitbucket.
2. Buka [Vercel Dashboard](https://vercel.com/new) dan impor repository tersebut.
3. Pada bagian **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Klik **Deploy**. Vercel akan mendeteksi Next.js 16 dan menjalankan `npm run build` secara otomatis.
5. Setelah deploy selesai, buka **Authentication -> URL Configuration** di Supabase Dashboard, lalu masukkan URL produksi Vercel Anda ke **Site URL** dan **Redirect URLs**.
