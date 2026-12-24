import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { StoryVisual } from "@/components/about/StoryVisual";

/** Home page band after the products. The full text lives on /about. */
export function OurStory() {
  return (
    <section aria-labelledby="our-story-title" className="mt-4 bg-white py-8 sm:py-10 lg:py-12">
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12">
        <StoryVisual className="aspect-[4/3] w-full lg:aspect-[5/4]" />
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#be185d]">Our story</p>
          <h2 id="our-story-title" className="mt-2 font-display text-[1.75rem] font-semibold leading-tight text-balance text-ink sm:text-4xl">
            Many Moods, One Mall 💛
          </h2>
          <div className="mt-4 grid gap-3 text-base leading-relaxed text-ink/80">
            <p>Welcome to Masti Mall, a Pakistani online store made for kids, families and happy homes.</p>
            <p>
              Every child has many moods. Some days they want to race cars, some days they want to build, draw, dress up
              or just hug a teddy bear. Parents have many moods too, and many needs. That&apos;s why we brought
              everything together in one place.
            </p>
            <p className="font-semibold text-ink">One mall. Every mood. Lots of smiles.</p>
          </div>
          <Link
            href="/about"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-5 font-display font-semibold text-white transition hover:bg-brand-dark"
          >
            Read our story
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </div>
      </div>
    </section>
  );
}
