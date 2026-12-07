export type ProductCategory = 'biji_kopi' | 'drip_bag' | 'alat_seduh';

export type OrderStatus = 'baru' | 'diproses' | 'selesai' | 'dibatalkan';

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  description: string;
  origin: string | null;
  weight_label: string | null;
  price: number;
  stock: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  id?: string;
  order_id?: string;
  product_id?: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  code: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
  note: string | null;
  status: OrderStatus;
  total_items: number;
  total_amount: number;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
}

export interface OrderReceipt {
  code: string;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
  note: string | null;
  total_items: number;
  total_amount: number;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}
