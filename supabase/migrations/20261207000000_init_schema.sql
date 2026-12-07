-- Schema for Kedai Seduh: guest checkout + realtime admin dashboard.
-- Money is stored as whole rupiah (integer), so no rounding issues.

create type public.order_status as enum ('baru', 'diproses', 'selesai', 'dibatalkan');

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null check (category in ('biji_kopi', 'drip_bag', 'alat_seduh')),
  description text not null default '',
  origin text,
  weight_label text,
  price integer not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  customer_phone text not null check (customer_phone ~ '^\+?[0-9]{9,15}$'),
  shipping_address text not null check (char_length(shipping_address) between 10 and 300),
  note text check (note is null or char_length(note) <= 300),
  status public.order_status not null default 'baru',
  total_items integer not null check (total_items > 0),
  total_amount bigint not null check (total_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  -- Name and price are snapshotted so later catalog edits never rewrite past orders.
  product_name text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99),
  subtotal bigint generated always as (unit_price::bigint * quantity) stored,
  unique (order_id, product_id)
);

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index orders_created_at_idx on public.orders (created_at desc);
create index orders_status_idx on public.orders (status);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- Row Level Security. Guests never touch orders directly; they go through place_order().
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.admin_users enable row level security;

create policy "Catalog is public, hidden products only for admins"
  on public.products for select
  to anon, authenticated
  using (is_active or public.is_admin());

create policy "Admins edit products"
  on public.products for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins read orders"
  on public.orders for select
  to authenticated
  using (public.is_admin());

create policy "Admins read order items"
  on public.order_items for select
  to authenticated
  using (public.is_admin());

create policy "Admins see their own admin row"
  on public.admin_users for select
  to authenticated
  using (user_id = auth.uid());

revoke insert, update, delete on public.orders, public.order_items, public.admin_users from anon, authenticated;
revoke insert, delete on public.products from anon, authenticated;
revoke update on public.products from anon;

-- Guest checkout. Prices come from the database, never from the client,
-- and rows are locked so two buyers cannot oversell the last unit.
create or replace function public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_shipping_address text,
  p_note text,
  p_items jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_code text;
  v_name text := trim(coalesce(p_customer_name, ''));
  v_phone text := case
    when left(trim(coalesce(p_customer_phone, '')), 1) = '+'
      then '+' || regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g')
    else regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g')
  end;
  v_address text := trim(coalesce(p_shipping_address, ''));
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_total_items integer := 0;
  v_total_amount bigint := 0;
  v_line record;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception using errcode = 'P0001', message = 'NAMA_TIDAK_VALID';
  end if;

  if v_phone !~ '^\+?[0-9]{9,15}$' then
    raise exception using errcode = 'P0001', message = 'HP_TIDAK_VALID';
  end if;

  if char_length(v_address) < 10 or char_length(v_address) > 300 then
    raise exception using errcode = 'P0001', message = 'ALAMAT_TIDAK_VALID';
  end if;

  if v_note is not null and char_length(v_note) > 300 then
    raise exception using errcode = 'P0001', message = 'CATATAN_TERLALU_PANJANG';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception using errcode = 'P0001', message = 'KERANJANG_KOSONG';
  end if;

  if jsonb_array_length(p_items) > 30 then
    raise exception using errcode = 'P0001', message = 'TERLALU_BANYAK_ITEM';
  end if;

  create temporary table _cart on commit drop as
    select (item ->> 'product_id')::uuid as product_id,
           sum((item ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as item
    group by 1;

  if exists (select 1 from _cart where product_id is null or quantity is null or quantity < 1 or quantity > 99) then
    raise exception using errcode = 'P0001', message = 'JUMLAH_TIDAK_VALID';
  end if;

  if exists (
    select 1 from _cart c
    where not exists (select 1 from public.products p where p.id = c.product_id)
  ) then
    raise exception using errcode = 'P0001', message = 'PRODUK_TIDAK_TERSEDIA';
  end if;

  -- Inner join avoids PostgreSQL's restriction against FOR UPDATE on outer-joined nullable rows.
  for v_line in
    select p.id, p.name, p.price, p.stock, p.is_active, c.quantity
    from _cart c
    join public.products p on p.id = c.product_id
    order by p.id
    for update of p
  loop
    if not v_line.is_active then
      raise exception using errcode = 'P0001', message = 'PRODUK_TIDAK_TERSEDIA';
    end if;
    if v_line.stock < v_line.quantity then
      raise exception using errcode = 'P0001',
        message = 'STOK_KURANG',
        detail = json_build_object('product', v_line.name, 'available', v_line.stock)::text;
    end if;
    v_total_items := v_total_items + v_line.quantity;
    v_total_amount := v_total_amount + v_line.price::bigint * v_line.quantity;
  end loop;

  loop
    v_code := 'KS-' || to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD') || '-'
      || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.orders where code = v_code);
  end loop;

  insert into public.orders (code, customer_name, customer_phone, shipping_address, note, total_items, total_amount)
  values (
    v_code,
    v_name,
    v_phone,
    v_address,
    v_note,
    v_total_items,
    v_total_amount
  )
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
  select v_order_id, p.id, p.name, p.price, c.quantity
  from _cart c
  join public.products p on p.id = c.product_id;

  update public.products p
  set stock = p.stock - c.quantity
  from _cart c
  where p.id = c.product_id;

  return v_code;
end;
$$;

-- Public order lookup by code. Returns only what the buyer needs, with the phone masked.
create or replace function public.get_order_by_code(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'code', o.code,
    'status', o.status,
    'customer_name', o.customer_name,
    'customer_phone', regexp_replace(o.customer_phone, '^(.{4}).*(.{3})$', '\1****\2'),
    'shipping_address', regexp_replace(o.shipping_address, '^(.{6}).*(.{6})$', '\1***\2'),
    'note', o.note,
    'total_items', o.total_items,
    'total_amount', o.total_amount,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_name', i.product_name,
        'unit_price', i.unit_price,
        'quantity', i.quantity,
        'subtotal', i.subtotal
      ) order by i.product_name)
      from public.order_items i
      where i.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where o.code = upper(trim(p_code));
$$;

-- Status changes go one way: baru -> diproses -> selesai, or baru/diproses -> dibatalkan.
-- Cancelling returns the stock to the catalog.
create or replace function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.order_status;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'BUKAN_ADMIN';
  end if;

  select status into v_current from public.orders where id = p_order_id for update;
  if v_current is null then
    raise exception using errcode = 'P0001', message = 'PESANAN_TIDAK_ADA';
  end if;

  if not (
    (v_current = 'baru' and p_status in ('diproses', 'dibatalkan'))
    or (v_current = 'diproses' and p_status in ('selesai', 'dibatalkan'))
  ) then
    raise exception using errcode = 'P0001', message = 'TRANSISI_TIDAK_VALID';
  end if;

  if p_status = 'dibatalkan' then
    update public.products p
    set stock = p.stock + i.quantity
    from public.order_items i
    where i.order_id = p_order_id and p.id = i.product_id;
  end if;

  update public.orders set status = p_status where id = p_order_id;
  return p_status;
end;
$$;

revoke execute on function public.place_order(text, text, text, text, jsonb) from public;
revoke execute on function public.get_order_by_code(text) from public;
revoke execute on function public.set_order_status(uuid, public.order_status) from public;
grant execute on function public.place_order(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.get_order_by_code(text) to anon, authenticated;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;

alter publication supabase_realtime add table public.orders, public.order_items, public.products;
