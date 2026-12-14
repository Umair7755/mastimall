import { StoreHome } from "@/components/home/StoreHome";
import { DEPARTMENT_MIX_WEIGHT } from "@/lib/finderGroups";
import { getDepartments, getHeroSlides, getProducts } from "@/lib/data";

export const metadata = {
  title: { absolute: "Masti Mall" },
  description: "Toys + décor. Full masti. Bacchon ke toys aur ghar ka décor — cash on delivery across Pakistan.",
  robots: { index: true, follow: true },
  alternates: { canonical: "https://www.mastimall.pk/" },
};

async function loadProducts(query) {
  try {
    const data = await getProducts(query);
    return data?.items || [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [slides, departments] = await Promise.all([getHeroSlides(), getDepartments().catch(() => [])]);
  const ordered = (departments.length ? departments : [{ slug: "toys", name: "Toys" }, { slug: "decor", name: "Decor" }]).sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  );

  const [allBuckets, newArrivals] = await Promise.all([
    Promise.all(ordered.map((dept) => loadProducts(`department=${dept.slug}&limit=24&sort=new`))),
    loadProducts("isNew=1&limit=24&sort=new"),
  ]);

  const deptPayload = ordered.map((dept, index) => ({
    slug: dept.slug,
    name: dept.name,
    weight: DEPARTMENT_MIX_WEIGHT[dept.slug] ?? 0.2,
    categories: (dept.categories || []).map((c) => ({
      slug: c.slug,
      name: c.name,
      color: c.color || "",
      active: c.active,
      emoji: c.emoji || "",
      image: c.image?.url || "",
    })),
    all: allBuckets[index] || [],
  }));

  return (
    <StoreHome
      slides={slides}
      departments={deptPayload}
      newArrivals={newArrivals}
    />
  );
}
