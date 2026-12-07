# DESIGN.md

Arah desain untuk Kedai Seduh (toko demo tes teknis PT Amarta Wiraguna Mandiri).
Sumber arah: warna dan motif dari kop surat dokumen tes AWM. Ditulis oleh agent atas
permintaan pemilik proyek, untuk direview pemilik.

## Identitas

- Produk: mini e-commerce pesan cepat tanpa akun (guest checkout) + dashboard admin real-time.
- Toko demo: Kedai Seduh, menjual biji kopi lokal, drip bag, dan alat seduh manual.
- Audiens toko: pembeli kopi rumahan di Indonesia, mayoritas buka dari ponsel.
- Audiens dashboard: pemilik toko / admin yang memantau pesanan masuk sepanjang hari.
- Kepribadian: hangat, rapi, langsung ke inti. Seperti kasir kedai yang cekatan, bukan aplikasi bank.

## Palet

Diambil dari tiga segmen bar di kop surat AWM. Teks pada warna terang sudah dicek dengan
`contrast-check.py` (WCAG AA).

| Peran | Hex | Asal | Dipakai untuk |
|---|---|---|---|
| Ink (teks utama) | `#1E2B45` | teks logo AWM | judul, teks badan, angka |
| Coral (aksen) | `#C93644` | segmen merah, digelapkan agar lolos 4.5:1 | satu aksi utama per layar, harga total |
| Coral terang | `#E8505B` | segmen merah asli | motif bar saja, tidak untuk teks |
| Peach | `#E9C6B9` | segmen tengah | permukaan sekunder, highlight baris baru |
| Slate | `#4D6875` | segmen kanan | teks sekunder kuat, grafik, status |
| Paper (latar) | `#FBF6F3` | turunan peach | latar halaman |
| Muted text | `#5B6472` | netral | label dan teks bantu (5.58:1 di Paper) |

Rasio terukur: Ink di Paper 12.3:1, Coral di Paper 4.78:1, putih di Coral 5.13:1,
Slate di Paper 5.51:1, Muted di Paper 5.58:1.

Aturan: Coral hanya untuk tombol aksi utama dan angka yang menentukan keputusan (total bayar,
pesanan baru). Bukan untuk ikon, garis, atau latar.

## Tipografi

- Plus Jakarta Sans untuk semua teks. Alasan: dirancang untuk identitas kota Jakarta, bentuknya
  geometris membulat seperti wordmark AWM, dan mendukung angka tabular untuk harga dan tabel.
- Angka uang dan tabel memakai `tabular-nums` supaya kolom rata.
- Tanpa label huruf kapital dengan tracking lebar.

## Motif identitas

Bar tiga segmen (coral 45%, peach 20%, slate 35%) dari kop surat AWM. Muncul di:
garis bawah header, tepi atas struk pesanan, dan header dashboard. Tidak dipakai di tempat lain.

## Bentuk dan kedalaman

- Radius: 8px untuk input dan tombol, 12px untuk panel. Tidak ada elemen berbentuk pil kecuali
  badge status pesanan (status nyata).
- Bayangan hanya untuk elemen yang benar-benar melayang: bar keranjang di ponsel dan dialog.
- Tanpa glassmorphism, tanpa glow, tanpa gradien.

## Tema

Terang saja. Alasan: identitas brand AWM terang (kertas putih, kop berwarna), dan toko dipakai
di siang hari dari ponsel. Tidak ada toggle tema, jadi tidak ada mode yang bisa rusak.

## Dial

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

- ENERGY 2: hangat lewat warna brand dan tipografi tebal di harga, tanpa dekorasi.
- RHYTHM 2: katalog dan dashboard konsisten, dengan satu jeda per layar (ringkasan keranjang,
  antrean pesanan baru).
- MOTION 1: hanya state hover/focus/press dan highlight singkat saat pesanan baru masuk.

## Design Read

Reading this as: toko online pesan cepat + panel admin operasional untuk pembeli kopi rumahan
dan pemilik toko di Indonesia, dalam bahasa visual brand AWM yang hangat dan rapi,
dial ENERGY 2 / RHYTHM 2 / MOTION 1.
