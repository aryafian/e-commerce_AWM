import type { ProductCategory } from './types';

const SLUG_IMAGE_MAP: Record<string, string> = {
  'aceh-gayo-natural': '/images/prod-beans-1.jpg',
  'toraja-sapan-washed': '/images/prod-beans-2.jpg',
  'flores-manggarai-honey': '/images/prod-beans-1.jpg',
  'bali-kintamani-washed': '/images/prod-beans-2.jpg',
  'drip-bag-nusantara-box': '/images/prod-drip-bag.jpg',
  'drip-bag-gayo-box': '/images/prod-drip-bag.jpg',
  'v60-ceramic-dripper-02': '/images/prod-v60.jpg',
  'kertas-filter-v60-100': '/images/prod-filter.jpg',
  'teko-leher-angsa-600ml': '/images/prod-kettle.jpg',
};

const CATEGORY_FALLBACK: Record<ProductCategory, string> = {
  biji_kopi: '/images/prod-beans-1.jpg',
  drip_bag: '/images/prod-drip-bag.jpg',
  alat_seduh: '/images/prod-v60.jpg',
};

export function getProductImage(slug: string, category: ProductCategory): string {
  return SLUG_IMAGE_MAP[slug] ?? CATEGORY_FALLBACK[category];
}
