import type { OrderStatus, ProductCategory } from './types';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
});

export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount);
}

export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

export function formatShortDate(iso: string): string {
  return shortDateFormatter.format(new Date(iso));
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  biji_kopi: 'Biji Kopi',
  drip_bag: 'Drip Bag',
  alat_seduh: 'Alat Seduh',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  baru: 'Baru',
  diproses: 'Diproses',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

// All status badges meet WCAG AA (>= 4.5:1) against their light surface.
export const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  baru: 'bg-[#FBE9EB] text-[#9E222F] border-[#E7B6BC]',
  diproses: 'bg-[#F5E6DF] text-[#7A3E2B] border-[#DFBFB0]',
  selesai: 'bg-[#E6EFEF] text-[#284B55] border-[#B6CFD4]',
  dibatalkan: 'bg-[#ECEEF1] text-[#495260] border-[#CDD3DC]',
};
