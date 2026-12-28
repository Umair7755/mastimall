import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ProductListing } from "@/components/catalog/ProductListing";
import { BuyBox } from "@/components/product/BuyBox";
import { Gallery } from "@/components/product/Gallery";
import { ProductGrid } from "@/components/product/ProductGrid";
import { RecentPurchaseBanner } from "@/components/product/RecentPurchaseBanner";
import { ReviewsPanel } from "@/components/product/ReviewsPanel";
import { StarRating } from "@/components/product/StarRating";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { ListingSkeleton } from "@/components/ui/Skeleton";
import { getCategory, getProduct, getProductSlugs, getProducts } from "@/lib/data";
import { productPath, productQuery } from "@/lib/paths";
import { catalogCoverage, hasPath, listingRobots } from "@/lib/coverage";
import {
  absoluteUrl,
  brandedTitle,
  listingSeoDescription,
  listingSeoTitle,
  metaTitle,
  MISSING_PAGE_METADATA,
  productSeoDescription,
  productSeoTitle,
} from "@/lib/seo";

export async function generateStaticParams(context) {
  try {
    const parent = context?.params ? await context.params : {};
    const slugs = await getProductSlugs();
    const items = slugs.filter((item) => {
      if (parent.department && item.department !== parent.department) return false;
      if (parent.category && item.category !== parent.category) return false;
      return true;
    });
    if (!items.length) return [{ slug: "pending" }];
    if (!parent.category) {
      return items.map((item) => ({ department: item.department, category: item.category, slug: item.slug }));
    }
    return items.map((item) => ({ slug: item.slug }));
  } catch {
    return [{ slug: "pending" }];
  }
}

export async function generateMetadata({ params }) {
  const { department, category, slug } = await params;

  const subcategory = await resolveSubcategory(department, category, slug);
  if (subcategory) {
    const canonical = `/${department}/${category}/${slug}`;
    const coverage = await catalogCoverage();
    return {
      title: metaTitle(listingSeoTitle(subcategory.category.seo, subcategory.category.name)),
      description: listingSeoDescription(subcategory.category.seo, subcategory.category.name),
      alternates: { canonical },
      robots: listingRobots(hasPath(coverage, canonical)),
    };
  }

  const data = await getProduct(slug).catch(() => null);
  const product = data?.product;
  if (!product) return MISSING_PAGE_METADATA;
  const title = productSeoTitle(product);
  const description = productSeoDescription(product);
  const canonical = productPath(product);
  const images = (product.images || [])
    .filter((image) => image?.url)
    .slice(0, 4)
    .map((image) => ({ url: absoluteUrl(image.url), alt: image.alt || product.title }));
  return {
    title: metaTitle(title),
    description,
    keywords: [product.title, product.brand, product.category?.name, ...(product.tags || [])].filter(Boolean),
    alternates: { canonical },
    openGraph: {
      type: "website",
      siteName: "Masti Mall",
      locale: "en_PK",
      url: canonical,
      title: brandedTitle(title),
      description,
      images,
    },
    twitter: {
      card: images.length ? "summary_large_image" : "summary",
      title: brandedTitle(title),
      description,
      images: images.map((image) => image.url),
    },
  };
}

async function resolveSubcategory(department, parentSlug, childSlug) {
  const data = await getCategory(department, childSlug).catch(() => null);
  if (!data?.category?.parent?.slug) return null;
  if (data.category.parent.slug !== parentSlug) return null;
  if (data.department?.slug && data.department.slug !== department) return null;
  return data;
}

async function SubcategoryListing({ department, category, slug, searchParams }) {
  const data = await resolveSubcategory(department, category, slug);
  if (!data?.category) notFound();

  const query = await searchParams;
  const qs = productQuery({ department, category: slug, searchParams: query });
  let result = { items: [], total: 0, page: 1, pages: 0 };
  let problem = "";
  try {
    result = (await getProducts(qs)) || result;
  } catch (error) {
    problem = error.message;
  }

  const parent = data.category.parent;
  const pathname = `/${department}/${category}/${slug}`;

  return (
    <div data-department={data.department.themeKey}>
      <ProductListing
        title={`${data.category.emoji ? `${data.category.emoji} ` : ""}${data.category.name}`}
        intro={data.category.seo?.intro}
        pathname={pathname}
        searchParams={query}
        result={result}
        filters={data.category.filters}
        problem={problem}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: data.department.name, href: `/${department}` },
          { label: parent.name, href: `/${department}/${category}` },
          { label: data.category.name, href: pathname },
        ]}
      />
    </div>
  );
}

async function ProductContent({ params }) {
  const { department, category, slug } = await params;
  const data = await getProduct(slug).catch(() => null);
  const product = data?.product;
  if (!product || product.department?.slug !== department) notFound();

  const pathCategorySlug = product.pathCategory?.slug || product.categoryParent?.slug || product.category?.slug;
  const leafSlug = product.category?.slug;
  if (category !== pathCategorySlug && category !== leafSlug) notFound();

  const canonical = productPath(product);
  if (`/${department}/${category}/${slug}` !== canonical) {
    redirect(canonical);
  }

  const path = canonical;
  const reviews = data?.reviews || [];
  const otherReviews = data?.otherReviews || [];
  const parentCategory = product.pathCategory || product.categoryParent || product.category;
  const leafCategory = product.category;
  const showLeaf =
    leafCategory?.slug && parentCategory?.slug && leafCategory.slug !== parentCategory.slug;

  const crumbs = [
    { label: "Home", href: "/" },
    { label: product.department?.name || "Shop", href: `/${department}` },
    { label: parentCategory?.name || "Shop", href: `/${department}/${parentCategory?.slug || category}` },
  ];
  if (showLeaf) {
    crumbs.push({
      label: leafCategory.name,
      href: `/${department}/${parentCategory.slug}/${leafCategory.slug}`,
    });
  }
  crumbs.push({ label: product.title, href: path });

  return (
    <div
      data-department={product.department?.themeKey}
      className="mx-auto w-full max-w-[1920px] px-2 py-6 pb-[calc(var(--mobile-chrome-bottom)+1.5rem)] sm:px-3 lg:px-4 xl:px-5 lg:pb-8"
    >
      <Breadcrumbs items={crumbs} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          description: product.description || productSeoDescription(product),
          url: absoluteUrl(path),
          sku: product.sku,
          category: [parentCategory?.name, showLeaf ? leafCategory.name : null].filter(Boolean).join(" > ") || undefined,
          image: (product.images || []).map((image) => absoluteUrl(image.url)),
          brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
          aggregateRating:
            product.ratingCount > 0
              ? {
                  "@type": "AggregateRating",
                  ratingValue: product.ratingAvg,
                  reviewCount: product.ratingCount,
                }
              : undefined,
          offers: {
            "@type": "Offer",
            priceCurrency: "PKR",
            price: product.currentPrice,
            availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            url: absoluteUrl(path),
            seller: { "@type": "Organization", name: "Masti Mall", url: absoluteUrl("/") },
          },
        }}
      />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Gallery product={product} />
        <div>
          <h1 className="font-display text-[28px] font-semibold leading-tight sm:text-[32px] lg:text-[44px]">
            {product.title}
          </h1>
          {product.ratingCount > 0 || product.ratingAvg > 0 ? (
            <div className="mt-3">
              <StarRating value={product.ratingAvg} count={product.ratingCount} size={18} />
            </div>
          ) : null}
          <div className="mt-4">
            <BuyBox product={product} />
          </div>
        </div>
      </div>
      <section className="mt-10 max-w-3xl">
        <h2 className="font-display text-2xl">About this toy</h2>
        {product.highlights?.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {product.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : null}
        {product.description ? <p className="mt-4 whitespace-pre-wrap">{product.description}</p> : null}
      </section>

      <ReviewsPanel product={product} initialReviews={reviews} otherReviews={otherReviews} />

      {data.related?.length ? (
        <section className="mt-12">
          <h2 className="font-display text-2xl lg:text-[32px]">Related toys</h2>
          <div className="mt-5">
            <ProductGrid products={data.related} />
          </div>
        </section>
      ) : null}

      <RecentPurchaseBanner productTitle={product.title} />
    </div>
  );
}

async function SlugContent({ params, searchParams }) {
  const { department, category, slug } = await params;
  const subcategory = await resolveSubcategory(department, category, slug);
  if (subcategory) {
    return (
      <SubcategoryListing
        department={department}
        category={category}
        slug={slug}
        searchParams={searchParams}
      />
    );
  }
  return <ProductContent params={params} />;
}

export default function SlugPage({ params, searchParams }) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <SlugContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
