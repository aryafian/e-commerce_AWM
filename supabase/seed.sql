-- Seed catalog for Kedai Seduh (demo store).
-- Run after initial migration. Safe to re-run with ON CONFLICT DO NOTHING.

insert into public.products (slug, name, category, description, origin, weight_label, price, stock, is_active)
values
  (
    'aceh-gayo-natural',
    'Aceh Gayo Natural',
    'biji_kopi',
    'Sangrai medium-light dengan rasa beri matang, gula aren, dan keasaman bersih.',
    'Takengon, Aceh',
    '250 g',
    115000,
    24,
    true
  ),
  (
    'toraja-sapan-washed',
    'Toraja Sapan Washed',
    'biji_kopi',
    'Sangrai medium dengan catatan cokelat hitam, rempah hangat, dan bodi seimbang.',
    'Tana Toraja, Sulsel',
    '250 g',
    120000,
    18,
    true
  ),
  (
    'flores-manggarai-honey',
    'Flores Manggarai Honey',
    'biji_kopi',
    'Proses honey dengan rasa madu hutan, karamel, dan akhir rasa kacang panggang.',
    'Manggarai, NTT',
    '250 g',
    118000,
    15,
    true
  ),
  (
    'bali-kintamani-washed',
    'Bali Kintamani Washed',
    'biji_kopi',
    'Karakter jeruk keprok yang segar dengan manis tebu untuk seduh V60 harian.',
    'Kintamani, Bali',
    '250 g',
    110000,
    20,
    true
  ),
  (
    'drip-bag-nusantara-box',
    'Drip Bag Nusantara (Isi 5)',
    'drip_bag',
    'Lima saset seduh praktis berisi campuran Gayo, Toraja, dan Kintamani. Tinggal tuang air panas.',
    'Campuran 3 Daerah',
    '5 x 12 g',
    58000,
    36,
    true
  ),
  (
    'drip-bag-gayo-box',
    'Drip Bag Aceh Gayo (Isi 5)',
    'drip_bag',
    'Kopi Gayo giling pas untuk seduh langsung di cangkir saat bepergian atau di kantor.',
    'Takengon, Aceh',
    '5 x 12 g',
    55000,
    28,
    true
  ),
  (
    'v60-ceramic-dripper-02',
    'Dripper Keramik V60 02',
    'alat_seduh',
    'Dripper keramik penahan panas stabil untuk 1 hingga 4 cangkir kopi seduh manual.',
    'Kapasitas 1-4 cangkir',
    'Ukuran 02',
    165000,
    12,
    true
  ),
  (
    'kertas-filter-v60-100',
    'Kertas Filter V60 (100 Lembar)',
    'alat_seduh',
    'Kertas saring putih tanpa pemutih klorin, cocok untuk dripper ukuran 02.',
    'Isi 100 lembar',
    'Ukuran 02',
    45000,
    40,
    true
  ),
  (
    'teko-leher-angsa-600ml',
    'Teko Leher Angsa 600 ml',
    'alat_seduh',
    'Baja tahan karat dengan corong presisi agar aliran air pour-over mudah dikendalikan.',
    'Baja tahan karat',
    '600 ml',
    245000,
    9,
    true
  )
on conflict (slug) do nothing;
