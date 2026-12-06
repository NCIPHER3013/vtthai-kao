import type { Product } from '../lib/supabase';

const cleanPhotoBySource = new Map([
  ['https://zkagrcybaiopszlbknfw.supabase.co/storage/v1/object/public/media/kg22m0mnysq39rkfr2erd6kw4s8hnn2c.jpeg', '/menu/boat-noodles.webp'],
  ['https://zkagrcybaiopszlbknfw.supabase.co/storage/v1/object/public/media/kg23wjxy11jfqwmfyccgwdqnn58hma3n.jpeg', '/menu/coconut-juice.webp'],
  ['https://zkagrcybaiopszlbknfw.supabase.co/storage/v1/object/public/media/kg22bn8s6c1nqy3kztnbnmbb858hnyfp.jpeg', '/menu/thai-milk-tea.webp'],
]);

export function productImageUrl(product: Pick<Product, 'image_url'>): string | undefined {
  const image = product.image_url;
  return image ? cleanPhotoBySource.get(image) ?? image : undefined;
}
