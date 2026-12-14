"use client";

import { useMemo } from "react";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { HeroSlider } from "@/components/home/HeroSlider";
import { HomeProductRail } from "@/components/home/HomeProductRail";
import { OurStory } from "@/components/home/OurStory";
import { TrustStrip } from "@/components/home/TrustStrip";
import { useCheckoutSettings } from "@/hooks/useCheckoutSettings";
import { DEPARTMENT_MIX_WEIGHT } from "@/lib/finderGroups";
import { formatPkr } from "@/lib/format";
import { mixProductsWeighted } from "@/lib/mixProducts";

/**
 * Home: categories → banners → products. Filters open from the header: beside search on phones,
 * beside New Arrivals on desktop.
 */
export function StoreHome({ slides = [], departments = [], newArrivals = [] }) {
  const delivery = useCheckoutSettings();
  const trustPoints = useMemo(
    () => [
      {
        title: "Flexible payment",
        text: "COD, JazzCash, or EasyPaisa. Wallet orders need a receipt at checkout.",
      },
      {
        title: "Prices checked again",
        text: "Totals are calculated on our server from live price and stock.",
      },
      {
        title: `Free delivery from ${formatPkr(delivery.freeShippingAt)}`,
        text: `Under that, delivery is ${formatPkr(delivery.nearFee)} in big cities and ${formatPkr(delivery.farFee)} elsewhere.`,
      },
      {
        title: "Toys + décor, one checkout",
        text: "Fill a cart with play and home pieces — one order, one track link.",
      },
    ],
    [delivery.farFee, delivery.freeShippingAt, delivery.nearFee]
  );

  const mixed = useMemo(
    () =>
      mixProductsWeighted(
        departments.map((dept) => ({
          items: dept.all || [],
          weight: dept.weight ?? DEPARTMENT_MIX_WEIGHT[dept.slug] ?? 0.2,
        })),
        24
      ),
    [departments]
  );

  /** Real product photos, used where the admin has not added a category or banner photo yet. */
  const allProducts = useMemo(
    () => [...departments.flatMap((dept) => dept.all || []), ...newArrivals],
    [departments, newArrivals]
  );

  const toys = departments.find((d) => d.slug === "toys");
  const decor = departments.find((d) => d.slug === "decor");
  const extras = departments.filter((d) => d.slug !== "toys" && d.slug !== "decor");

  return (
    <div className="pb-4">
      <h1 className="sr-only">Masti Mall: online toys and home decor store in Pakistan</h1>
      <CategoryStrip departments={departments} products={allProducts} />
      <HeroSlider slides={slides} products={allProducts} />

      <div className="mt-1 space-y-1 sm:mt-2 sm:space-y-2">
        <HomeProductRail theme="mix" products={mixed} />
        <HomeProductRail theme="arrivals" products={newArrivals} />

        {toys?.all?.length ? <HomeProductRail theme="toysAll" products={toys.all} /> : null}
        {decor?.all?.length ? <HomeProductRail theme="decorAll" products={decor.all} /> : null}

        {extras.map((dept) => (
          <HomeProductRail
            key={dept.slug}
            theme="toysAll"
            title={`All ${dept.name || dept.slug}`}
            text={`Browse the ${dept.name || dept.slug} shelf.`}
            moreHref={`/${dept.slug}`}
            products={dept.all}
          />
        ))}
      </div>

      <OurStory />

      <TrustStrip title="Why Masti Mall" points={trustPoints} />
    </div>
  );
}
