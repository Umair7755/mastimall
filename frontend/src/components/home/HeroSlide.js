import Link from "next/link";
import { ArrowRight, Sparkle } from "@/components/icons";
import { cn } from "@/lib/cn";
import { isPhoto } from "@/lib/paths";

/** Banner colours the admin can pick: plain background, and the same colour as a fade over a photo. */
export const HERO_TONES = {
  night: { label: "Night blue", rgb: "15 23 42", background: "linear-gradient(115deg, #0f172a, #1e3a8a 60%, #4f46e5)" },
  brand: { label: "Masti purple", rgb: "49 46 129", background: "linear-gradient(115deg, #312e81, #4f46e5 60%, #9333ea)" },
  berry: { label: "Berry pink", rgb: "112 26 69", background: "linear-gradient(115deg, #701a45, #be185d 60%, #ea580c)" },
  forest: { label: "Forest green", rgb: "19 78 74", background: "linear-gradient(115deg, #134e4a, #0f766e 60%, #0d9488)" },
};

/** Product photos of the category the banner links to, else the newest ones. */
function pickPhotos(products, href) {
  const [, department, category] = String(href || "").split(/[?#]/)[0].split("/");
  const withPhoto = products.filter((product) => isPhoto(product.images?.[0]?.url));
  const inCategory = withPhoto.filter((item) => item.department?.slug === department && item.pathCategory?.slug === category);
  const inDepartment = withPhoto.filter((item) => item.department?.slug === department);
  const list = [inCategory, inDepartment, withPhoto].find((items) => items.length >= 3) || withPhoto;
  return [...new Set(list.map((item) => item.images[0].url))].slice(0, 3);
}

/** Phones: a small fan above the text. Wider: a loose pile on the right. */
const TILES = [
  "-rotate-6 @2xl:left-[2%] @2xl:top-[20%] @2xl:w-[46%]",
  "z-10 -translate-y-1.5 @2xl:z-0 @2xl:translate-y-0 @2xl:rotate-6 @2xl:right-[2%] @2xl:top-[4%] @2xl:w-[42%]",
  "rotate-6 @2xl:rotate-2 @2xl:bottom-[3%] @2xl:right-[12%] @2xl:w-[44%]",
];

/**
 * One banner, also used as the admin preview. It sizes itself by the box it sits in (container queries),
 * so the preview matches the store. The parent needs the `@container` class.
 */
export function HeroSlide({ slide, products = [], priority = false, preview = false }) {
  const tone = HERO_TONES[slide.tone] || HERO_TONES.night;
  const photos = slide.image || slide.imageOnly ? [] : pickPhotos(products, slide.ctaHref);
  const loading = priority ? "eager" : "lazy";
  const longTitle = `${slide.title || ""}${slide.highlight || ""}`.length > 48;
  const external = /^https?:/i.test(slide.ctaHref || "");

  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: tone.background, "--tone": tone.rgb }}>
      {slide.image ? (
        <picture>
          {slide.mobileImage ? <source media="(max-width: 767px)" srcSet={slide.mobileImage} /> : null}
          <img
            src={slide.image}
            alt={slide.imageOnly ? slide.title || slide.ctaLabel || "Offer" : ""}
            loading={loading}
            fetchPriority={priority ? "high" : "auto"}
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
      ) : null}

      {slide.image && !slide.imageOnly ? (
        <>
          {/* Phone: text sits at the bottom. Wider: text sits on the left. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(to_top,rgb(var(--tone)/0.97)_15%,rgb(var(--tone)/0.84)_48%,rgb(var(--tone)/0)_78%)] @2xl:hidden"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden bg-[linear-gradient(to_right,rgb(var(--tone)/0.95),rgb(var(--tone)/0.84)_36%,rgb(var(--tone)/0)_74%)] @2xl:block"
          />
        </>
      ) : null}

      {photos.length >= 3 ? (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-7 @2xl:flex @2xl:items-center @2xl:inset-x-auto @2xl:inset-y-5 @2xl:right-[7%] @2xl:w-[36%] @5xl:right-[9%] @5xl:w-[34%]"
        >
          <div className="flex justify-center -space-x-2 @2xl:relative @2xl:mx-auto @2xl:block @2xl:aspect-square @2xl:w-full @2xl:space-x-0 @5xl:h-full @5xl:w-auto">
            {photos.map((url, index) => (
              <span
                key={url}
                className={cn("relative aspect-square w-24 overflow-hidden rounded-[18%] border-4 border-white bg-white shadow-lift @2xl:absolute", TILES[index])}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" loading={loading} draggable={false} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {slide.imageOnly ? null : (
        <div
          className={cn(
            "relative flex h-full items-end px-5 pb-12 text-white @2xl:items-center @2xl:px-16 @2xl:pb-12 @2xl:pt-8 @5xl:px-24",
            slide.image ? "pt-20" : photos.length >= 3 ? "pt-36" : "pt-10"
          )}
        >
          <div className={cn("w-full max-w-xl text-center @2xl:text-left", photos.length >= 3 && "@2xl:max-w-[55%] @5xl:max-w-xl")}>
            {slide.badge ? (
              <p className="inline-flex items-center gap-2 rounded-full border border-sun/60 bg-black/45 px-3 py-1 text-xs font-bold uppercase tracking-wide text-sun">
                <span className="h-1.5 w-1.5 rounded-full bg-sun" aria-hidden="true" />
                {slide.badge}
              </p>
            ) : null}
            <h2
              className={cn(
                "mt-3 font-display font-semibold leading-[1.08] text-balance break-words",
                longTitle ? "text-2xl @2xl:text-4xl" : "text-[2rem] @2xl:text-5xl @6xl:text-[3.5rem]"
              )}
            >
              {slide.title}
              {slide.highlight ? <span className="block text-sun">{slide.highlight}</span> : null}
            </h2>
            {slide.text ? (
              <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-white/90 @2xl:mx-0 @2xl:text-[17px]">{slide.text}</p>
            ) : null}
            {slide.ctaLabel && slide.ctaHref ? (
              <Link
                href={slide.ctaHref}
                target={external ? "_blank" : undefined}
                tabIndex={preview ? -1 : undefined}
                className="relative z-10 mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-sun px-6 font-display text-base font-semibold text-ink shadow-press-sun transition hover:brightness-105 active:translate-y-0.5 active:shadow-none @2xl:text-lg"
              >
                {slide.ctaLabel}
                <ArrowRight aria-hidden="true" size={18} strokeWidth={2.5} />
              </Link>
            ) : null}
            {slide.points?.length ? (
              <ul className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-semibold @2xl:justify-start">
                {slide.points.map((point) => (
                  <li key={point} className="inline-flex items-center gap-1.5">
                    <Sparkle aria-hidden="true" size={13} className="fill-sun text-sun" />
                    {point}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      )}

      {/* A photo that already has its own text is one big link. */}
      {slide.imageOnly && slide.ctaHref ? (
        <Link
          href={slide.ctaHref}
          target={external ? "_blank" : undefined}
          tabIndex={preview ? -1 : undefined}
          aria-label={slide.title || slide.ctaLabel || "Open offer"}
          className="absolute inset-0"
        />
      ) : null}
    </div>
  );
}
