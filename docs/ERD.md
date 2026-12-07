# Entity Relationship Diagram (ERD)

Skema database didefinisikan di `supabase/migrations/20261207000000_init_schema.sql`. Seluruh nilai uang disimpan sebagai bilangan bulat rupiah (`integer` / `bigint`) untuk menghindari galat pembulatan desimal.

## Diagram Relasi Entitas

```mermaid
erDiagram
    products {
        uuid id PK
        text slug UK
        text name
        text category
        text description
        text origin
        text weight_label
        integer price
        integer stock
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    orders {
        uuid id PK
        text code UK
        text customer_name
        text customer_phone
        text shipping_address
        text note
        order_status status
        integer total_items
        bigint total_amount
        timestamptz created_at
        timestamptz updated_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        text product_name
        integer unit_price
        integer quantity
        bigint subtotal
    }

    admin_users {
        uuid user_id PK,FK
        timestamptz created_at
    }

    orders ||--|{ order_items : "memiliki"
    products ||--o{ order_items : "dipesan_dalam"
```

## Penjelasan Tabel & Kebijakan Akses (RLS)

1. **`public.products`**
   - Menyimpan katalog produk (`biji_kopi`, `drip_bag`, `alat_seduh`), harga, stok, dan status aktif.
   - **RLS:** `SELECT` terbuka untuk produk `is_active = true` (atau semua produk bagi admin); `UPDATE` hanya diizinkan untuk admin.

2. **`public.orders`**
   - Menyimpan header transaksi pelanggan tamu, lengkap dengan kode unik (`KS-YYMMDD-XXXXXXXX`, 8 karakter hex acak) dan status (`baru`, `diproses`, `selesai`, `dibatalkan`).
   - **RLS:** Hanya admin (`public.is_admin()`) yang dapat melakukan `SELECT`. Pelanggan tamu membuat pesanan lewat fungsi `place_order` dan melihat struk lewat `get_order_by_code` (nomor HP dan sebagian alamat disamarkan).

3. **`public.order_items`**
   - Menyimpan rincian produk per pesanan dengan constraint unik `(order_id, product_id)`.
   - Menyimpan snapshot `product_name` dan `unit_price`, serta kolom terhitung `subtotal` (`unit_price * quantity`).
   - **RLS:** Hanya dapat dibaca oleh admin.

4. **`public.admin_users`**
   - Berisi daftar `user_id` yang terhubung ke `auth.users` sebagai admin resmi dashboard.
   - **RLS:** Pengguna terautentikasi hanya dapat membaca baris miliknya sendiri (`user_id = auth.uid()`).

## Fungsi RPC & Realtime

- `place_order(...)`: `SECURITY DEFINER`, mengunci baris produk (`FOR UPDATE`), memvalidasi stok, menghitung total dari harga database, membuat order + item, dan mengurangi stok secara atomik.
- `get_order_by_code(p_code)`: `SECURITY DEFINER`, mengembalikan rincian pesanan untuk halaman struk publik dengan nomor HP dan bagian tengah alamat yang disamarkan.
- `set_order_status(p_order_id, p_status)`: `SECURITY DEFINER`, memvalidasi hak admin serta transisi status satu arah (`baru -> diproses -> selesai`, atau `baru/diproses -> dibatalkan`), dan mengembalikan stok saat pesanan dibatalkan.
- Publikasi `supabase_realtime` diaktifkan pada tabel `orders`, `order_items`, dan `products`.
