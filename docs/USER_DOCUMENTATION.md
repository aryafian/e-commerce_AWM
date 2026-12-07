# Dokumentasi Pengguna (User Documentation) — Kedai Seduh

Panduan ini menjelaskan cara menggunakan aplikasi **Kedai Seduh** dari sisi pengguna non-teknis, mulai dari memilih produk hingga memantau pesanan.

---

## 1. Halaman Utama (Landing Page)

Pada halaman utama (`/`), pengunjung langsung melihat tampilan pembuka dengan 3 slide foto kopi, ringkasan jumlah varian & stok yang tersedia, cerita singkat *Kopi Nusantara. Seduh Setiap Hari.*, serta 4 produk pilihan pada bagian **Koleksi Terbaru**.

- Di bagian atas tersedia **headbar** yang selalu mengikuti saat halaman digulir (*scroll*), berisi menu `Katalog`, `Tentang`, `Cek Pesanan`, tombol `Pesan` (yang otomatis berubah menjadi ikon keranjang beserta jumlah item setelah Anda memilih produk), serta ikon profil akun di sebelah kanan untuk masuk ke akun pelanggan atau admin.

### Tampilan Desktop
![Tampilan Desktop Halaman Utama](screenshots/01-landing-desktop.png)

### Tampilan Mobile
![Tampilan Mobile Halaman Utama](screenshots/06-landing-mobile.png)

---

## 2. Katalog Lengkap & Pemesanan Tanpa Login (Guest Checkout)

Untuk melihat seluruh produk dan melakukan pemesanan lengkap, buka menu **Katalog** (`/katalog`) atau klik **Lihat Semua Produk** pada bagian *Koleksi Terbaru*.

### Cara Memesan Produk (Multi-Produk)
1. Gunakan tombol kategori (**Semua**, **Biji Kopi**, **Drip Bag**, **Alat Seduh**) atau kotak pencarian untuk menemukan produk yang diinginkan.
2. Klik **`+ Tambah`** pada satu atau beberapa produk berbeda sekaligus. Tombol akan berubah menjadi pengatur jumlah **`-`** dan **`+`**.
3. Setelah selesai memilih, klik ikon keranjang di pojok kanan atas (atau bar keranjang di bagian bawah layar), atau gulir ke bagian **Ringkasan Pesanan** di halaman Katalog.
4. Isi formulir pengiriman: **Nama Pemesan**, **Nomor WhatsApp / HP**, **Alamat Pengiriman**, dan **Catatan** (opsional).
5. Klik **`Kirim Pesanan Sekarang`**. Sistem akan mencatat pesanan dan langsung menampilkan halaman struk berisi **Kode Pesanan** unik Anda.

### Tampilan Desktop Katalog
![Tampilan Desktop Katalog](screenshots/02-katalog-desktop.png)

### Tampilan Mobile Katalog
![Tampilan Mobile Katalog](screenshots/07-katalog-mobile.png)

---

## 3. Halaman Tentang Kami

Menu **Tentang** (`/tentang`) menjelaskan profil Kedai Seduh serta ringkasan 3 langkah memesan kopi tanpa perlu membuat akun.

![Halaman Tentang Kami](screenshots/03-tentang-desktop.png)

---

## 4. Halaman Cek Pesanan & Struk Pelanggan

Pelanggan dapat memantau status pesanan kapan saja tanpa perlu login:
1. Buka menu **Cek Pesanan** (`/cek-pesanan`).
2. Masukkan **Kode Pesanan** yang tertera pada struk Anda (contoh: `KS-261207-A1B2C3D4`).
3. Klik **`Lihat Struk Pesanan`** untuk melihat rincian produk, total bayar, dan status terbaru (*Baru*, *Diproses*, *Selesai*, atau *Dibatalkan*).

![Halaman Cek Pesanan](screenshots/04-cek-pesanan-desktop.png)

---

## 5. Halaman Masuk & Daftar Akun

Klik ikon profil di pojok kanan atas header untuk membuka halaman akses (`/admin/login`):
- **Masuk:** Digunakan oleh akun pelanggan maupun akun admin untuk masuk menggunakan email dan kata sandi (dilengkapi ikon mata untuk menampilkan/menyembunyikan kata sandi).
- **Daftar Akun:** Digunakan oleh pelanggan baru untuk mendaftarkan akun menggunakan nama lengkap, email, dan kata sandi.
- **Cek Pesanan:** Akses cepat untuk langsung melacak pesanan menggunakan kode struk.

![Halaman Masuk dan Daftar Akun](screenshots/05-login-desktop.png)

---

## 6. Panel Admin Real-time (Untuk Pengelola Toko)

Setelah masuk menggunakan akun admin lalu membuka `/admin`, pengelola toko dapat:
- Memantau indikator koneksi **Live** (pesanan baru dari halaman toko muncul otomatis di baris teratas tanpa refresh).
- Melihat ringkasan penjualan (*Pesanan Perlu Diproses*, *Pendapatan Hari Ini*, dan *Total Pendapatan*) beserta grafik omzet harian dan 5 produk terlaris sesuai rentang waktu (`7d`, `30d`, `90d`, `Semua`).
- Mengubah status pesanan pada tab **Orders** atau **Dashboard** (`Proses` -> `Selesai`, atau `Batalkan` yang otomatis mengembalikan stok produk ke katalog).
- Mengatur jumlah stok (`-` / `+`) serta menyembunyikan atau mengaktifkan kembali produk secara langsung pada tab **Products**.
