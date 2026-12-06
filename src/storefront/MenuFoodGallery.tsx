import type { Product } from '../lib/supabase';
import { productImageUrl } from './productMedia';

export default function MenuFoodGallery({ products }: { products: Product[] }) {
  const featured = products
    .filter((product) => product.price > 0 && productImageUrl(product))
    .slice(0, 8);
  if (!featured.length) return null;

  return (
    <details className="vt-card my-8 px-5 py-4">
      <summary className="cursor-pointer text-sm font-semibold">See photos of our signature dishes</summary>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {featured.map((product) => (
          <figure key={product.id}>
            <img
              src={productImageUrl(product)}
              alt={product.name}
              loading="lazy"
              className="aspect-square w-full rounded-xl object-cover"
            />
            <figcaption className="mt-2 text-xs text-[color:var(--vt-muted)]">{product.name}</figcaption>
          </figure>
        ))}
      </div>
    </details>
  );
}
