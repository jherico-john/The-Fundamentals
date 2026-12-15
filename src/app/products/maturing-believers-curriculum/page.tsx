import ProductPageTemplate from '@/components/ProductPageTemplate';
import { getActiveProductBySlug } from '@/lib/products';

// v7 — name, tagline, description and price all come from the central registry
// (src/lib/products.ts). No cover image is set: the old banners carried the
// discontinued product names. Add public/banner/banner_maturing-believers-curriculum.png and a
// coverImage line here once the new artwork exists.
export default function Page() {
  const p = getActiveProductBySlug('maturing-believers-curriculum')!;
  return (
    <ProductPageTemplate
      config={{
        slug: 'maturing-believers-curriculum',
        name: p.name,
        tagline: p.tagline,
        description: p.description!,
        price: p.price,
        originalPrice: p.originalPrice,
        summary: `Stage ${p.stage} · Instant digital download`,
      }}
    />
  );
}
