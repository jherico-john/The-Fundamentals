'use client';
// ProductPageTemplate — v7
// Shared checkout page for the three v7 curricula (New Believers, Maturing Believers,
// Multiplying Believers). Fundamentals has its own page at /checkout.
// v7: the discontinued products and the All-in-One Bundle are gone, so the bundle
// countdown / "Includes" branches were removed.
//
// v6: payment-only checkout. "What's Inside" and the testimonials are removed (the
// funnel page already shows them). Section order: title & description → video →
// fixed "go to payment" button → step-by-step tutorial → price & payment →
// having a problem. See CheckoutFlow.
// UNCHANGED: Meta Lead + TikTok ViewContent + Google Ads view-content events.

import { useEffect } from 'react';
import NavBar from '@/components/NavBar';
import CheckoutFlow from '@/components/CheckoutFlow';
import SiteFooter from '@/components/SiteFooter';
import { useGoogleAds } from '@/lib/useGoogleAds';
import { type ActiveSlug } from '@/lib/products';
import { useMetaPixel } from '@/lib/useMetaPixel';
import { useTikTokPixel } from '@/lib/useTikTokPixel';

export interface ProductConfig {
  /** Must match a products.ts ACTIVE slug (never a legacy one) */
  slug: Exclude<ActiveSlug, 'fundamentals'>;
  name: string;
  tagline: string;
  description: string;
  price: number;
  originalPrice: number;
  coverImage?: string;
  /** Optional one-line summary shown on the price card */
  summary?: string;
}

const CUR = process.env.NEXT_PUBLIC_CURRENCY || 'PHP';

export default function ProductPageTemplate({ config }: { config: ProductConfig }) {
  const pixel  = useMetaPixel();
  const tiktok = useTikTokPixel();
  const google = useGoogleAds();

  // Fire Meta Lead + TikTok ViewContent + Google view-content when any product's
  // checkout page loads. config.name and config.price are dynamic per product.
  useEffect(() => {
    const safePrice = Number.isFinite(config.price) ? config.price : 0;
    const safeCurrency = CUR || 'PHP';
    // Each helper skips automatically when this device already bought the product
    pixel.trackLead({ name: config.name, price: safePrice, currency: safeCurrency, contentId: config.slug });
    tiktok.trackViewContent({ name: config.name, price: safePrice, currency: safeCurrency, contentId: config.slug });
    google.trackViewContent({ slug: config.slug, name: config.name, price: safePrice, currency: safeCurrency });
  }, [config.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="min-h-screen bg-bg">
      <NavBar product={config.name} />

      <div className="max-w-5xl mx-auto px-4 py-10 md:py-12">

        {/* 1. Title & Description */}
        <section className="text-center mb-10" aria-labelledby="page-title">
          <p className="text-sm font-medium text-muted mb-3">Pay with GCash or any bank or e-wallet · Instant access</p>
          <h1 id="page-title" className="text-4xl md:text-5xl font-bold mb-4 text-fg">{config.name}</h1>
          <p className="text-lg text-fg2 max-w-2xl mx-auto mb-2">{config.tagline}</p>
          <p className="text-base text-muted max-w-2xl mx-auto">{config.description}</p>
        </section>

        {/* 2 – 6. Video · fixed button · tutorial · price & payment · help */}
        <CheckoutFlow
          slug={config.slug}
          name={config.name}
          price={config.price}
          originalPrice={config.originalPrice}
          coverImage={config.coverImage}
          summary={config.summary}
        />

        <SiteFooter pageName={config.name} />
      </div>
    </main>
  );
}
