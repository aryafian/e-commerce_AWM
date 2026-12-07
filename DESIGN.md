# DESIGN.md

Arah desain untuk Kedai Seduh, menerapkan 100% bahasa visual editorial-luxury dari
desain buatan pemilik proyek (diadaptasi ke produk kopi & alat seduh manual).

## Identitas & Mood

- Produk: mini e-commerce pesan cepat tanpa akun (guest checkout) + dashboard admin real-time.
- Bahasa visual: warm amber sunset, dark espresso, putih galeri, dan tipografi hybrid
  kaligrafi inisial (Pinyon Script) + sans-serif ringan (Plus Jakarta Sans).
- Kepribadian: tenang, editorial, hangat, dan fokus pada fotografi produk.

## Palet (Terverifikasi WCAG AA via contrast-check.py)

| Peran | Hex | Dipakai untuk |
|---|---|---|
| Canvas | `#FFFFFF` | latar halaman utama dan bagian katalog |
| Studio Card | `#F7F5F2` | latar kartu produk standar |
| Espresso Ink | `#1A1411` | teks utama (18.23:1), tombol gelap, footer |
| Muted Warm | `#635B55` | label sekunder dan deskripsi (6.65:1 di putih) |
| Taupe-Espresso Featured | `#B7A693` -> `#564234` | kartu produk unggulan / terpilih (teks putih 8.43:1+) |
| Warm Amber Accent | `#E28B3A` / `#9A4D18` | atmosfer cahaya hero & indikator penekanan (6.09:1 teks) |

## Tipografi

- Display initial: `Pinyon Script` hanya untuk huruf pertama pada judul besar (`Seduh`,
  `Koleksi Terbaru`, `Kopi Nusantara`) persis seperti desain pemilik.
- Teks utama & UI: `Plus Jakarta Sans` (light 300 untuk display, regular/medium/semibold
  untuk UI) dengan `tabular-nums` pada harga dan tabel.

## Override R-37 dari Pemilik Desain

Desain buatan pemilik secara eksplisit menggunakan:
- Tombol CTA berbentuk pil (`rounded-full`) dengan lingkaran panah `->`.
- 3 badge kaca tipis di sisi kiri hero.
- Kartu produk dengan sudut membulat (`20px`) dan kartu unggulan berlatar gradien taupe-espresso.

Sesuai R-37, elemen tersebut dipertahankan sebagai identitas resmi pemilik, sambil tetap
mematuhi Hard Gate R-17/R-24/R-25/R-32 (seluruh angka bersumber dari data katalog nyata,
seluruh tautan navigasi berfungsi, kontras memenuhi WCAG AA, dan navigasi keyboard aktif).

## Dial

Dial: ENERGY 3 / RHYTHM 3 / MOTION 2

- MOTION 2: entrance hero bertahap saat web dibuka, transisi masuk halaman (`template.tsx`),
  dan scroll-reveal satu kali (`Reveal.tsx`) yang mematuhi `prefers-reduced-motion: reduce`.

## Design Read

Reading this as: toko online kopi editorial dengan guest checkout cepat dan panel admin
real-time, mengikuti 100% desain editorial warm-amber & espresso milik pemilik proyek,
dial ENERGY 3 / RHYTHM 3 / MOTION 2.
