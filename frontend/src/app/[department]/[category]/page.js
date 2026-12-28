import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProductListing } from "@/components/catalog/ProductListing";
import { ListingSkeleton } from "@/components/ui/Skeleton";
import { getCategory, getDepartments, getProducts } from "@/lib/data";
import { productQuery } from "@/lib/paths";
import { catalogCoverage, hasPath, listingRobots } from "@/lib/coverage";
import { MISSING_PAGE_METADATA, listingSeoDescription, listingSeoTitle, metaTitle } from "@/lib/seo";

export async function generateStaticParams(context) {
  try {
    const parent = context?.params ? await context.params : {};
    const departments = await getDepartments();
    const department = departments.find((item) => item.slug === parent.department) || departments[0];
    const categories = department?.categories || [];
    if (!categories.length) return [{ category: "remote-control" }];
    return categories.map((category) => ({ category: category.slug }));
  } catch {
    return [{ category: "remote-control" }];
  }
}

export async function generateMetadata({ params }) {
  const { department, category } = await params;
  const data = await getCategory(department, category).catch(() => null);
  if (!data?.category) return MISSING_PAGE_METADATA;
  const canonical = data.category.parent?.slug
    ? `/${department}/${data.category.parent.slug}/${category}`
    : `/${department}/${category}`;
  const coverage = await catalogCoverage();
  return {
    title: metaTitle(listingSeoTitle(data.category.seo, data.category.name)),
    description: listingSeoDescription(data.category.seo, data.category.name),
    alternates: { canonical },
    robots: listingRobots(hasPath(coverage, canonical)),
  };
}

async function CategoryContent({ params, searchParams }) {
  const { department, category } = await params;
  const query = await searchParams;
  const data = await getCategory(department, category).catch(() => null);
  if (!data?.category) notFound();

  if (data.category.parent?.slug) {
    redirect(`/${department}/${data.category.parent.slug}/${category}`);
  }

  const qs = productQuery({ department, category, searchParams: query });
  let result = { items: [], total: 0, page: 1, pages: 0 };
  let problem = "";
  try {
    result = (await getProducts(qs)) || result;
  } catch (error) {
    problem = error.message;
  }

  const children = data.category.children || [];
  const subcategoryTiles = children.map((child) => ({
    slug: child.slug,
    name: child.emoji ? `${child.emoji} ${child.name}` : child.name,
    href: `/${department}/${category}/${child.slug}`,
    image: child.image,
    color: child.color,
  }));

  return (
    <div data-department={data.department.themeKey}>
      {children.length ? (
        <div className="mx-auto w-full max-w-[1920px] px-2 pt-6 sm:px-3 lg:px-4 xl:px-5">
          <div className="flex flex-wrap gap-2">
            {children.map((child) => (
              <Link
                key={child.id || child.slug}
                href={`/${department}/${category}/${child.slug}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line/70 bg-white px-3.5 text-sm font-semibold text-ink shadow-sm transition hover:border-brand/30 hover:bg-brand-soft/40"
              >
                {child.emoji ? <span aria-hidden="true">{child.emoji}</span> : null}
                {child.name}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
      <ProductListing
        title={data.category.emoji ? `${data.category.emoji} ${data.category.name}` : data.category.name}
        intro={data.category.seo?.intro}
        pathname={`/${department}/${category}`}
        searchParams={query}
        result={result}
        filters={data.category.filters}
        problem={problem}
        categories={subcategoryTiles}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: data.department.name, href: `/${department}` },
          { label: data.category.name, href: `/${department}/${category}` },
        ]}
      />
    </div>
  );
}

export default function CategoryPage({ params, searchParams }) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <CategoryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
