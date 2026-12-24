import Link from "next/link";
import { MessageCircle } from "@/components/icons";
import { StoryVisual } from "@/components/about/StoryVisual";
import { SUPPORT_WHATSAPP_URL } from "@/lib/contact";

export const metadata = {
  title: "About Us",
  description:
    "Masti Mall is a Pakistani online store for kids, families and happy homes: toys, baby essentials, kids' fashion, school supplies and useful things for the home.",
  alternates: { canonical: "/about" },
};

const SHELVES = [
  ["🚗", "Cars, Bikes & Remote Toys", "remote cars, helicopters, ride-on cars, bicycles and more"],
  ["🏎️", "Diecast Collection", "detailed metal model cars and planes"],
  ["🔫", "Blasters & Battle Zone", "water guns, Nerf, gel blasters and action figures"],
  ["👶", "Little Baby World", "walkers, prams, feeding items and baby care"],
  ["🧠", "Learn & Create", "building blocks, science kits and smart learning toys"],
  ["🖍️", "Colours, Crafts & School Stuff", "art supplies, stationery and school bags"],
  ["🎲", "Games, Play & Outdoor Fun", "family games, puzzles, dolls, swings, slides and pools"],
  ["👗", "Kids Style & Dress-Up", "clothes, shoes and fun costumes"],
  ["🏠", "Home & Handy Gadgets", "home décor, clocks, mini fans and cool gadgets"],
];

/** The return line matches /returns: damaged, faulty, wrong or missing items, reported within 24 hours. */
const REASONS = [
  ["✅", "Quality first", "we check our products so you get what you see"],
  ["📝", "Honest descriptions", "clear details, real ages, and no false promises"],
  ["📦", "Careful packing", "your order arrives safe and ready to enjoy"],
  ["🚚", "Delivery all over Pakistan", "", "/shipping"],
  ["💵", "Cash on delivery available", ""],
  ["🔄", "Exchange and return policy", "for damaged, faulty, wrong or missing items", "/returns"],
  ["💬", "Friendly support", "real people ready to help you before and after you buy"],
];

function Section({ eyebrow, children, className = "" }) {
  return (
    <section className={`rounded-card border border-line/60 bg-white p-5 shadow-soft sm:p-8 ${className}`}>
      <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{eyebrow}</h2>
      <div className="mt-4 grid gap-3 text-base leading-relaxed text-ink/80">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-3 py-6 sm:gap-6 sm:px-6 sm:py-10">
      <section className="grid items-center gap-6 rounded-card bg-white p-5 shadow-soft sm:p-8 lg:grid-cols-2 lg:gap-12">
        <StoryVisual priority className="aspect-[4/3] w-full" />
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#be185d]">About Masti Mall</p>
          <h1 className="mt-2 font-display text-[2rem] font-semibold leading-tight text-balance text-ink sm:text-[2.5rem]">
            Many Moods, One Mall 💛
          </h1>
          <h2 className="mt-5 font-display text-xl font-semibold text-ink">Who we are</h2>
          <div className="mt-2 grid gap-3 text-base leading-relaxed text-ink/80">
            <p>Welcome to Masti Mall, a Pakistani online store made for kids, families and happy homes.</p>
            <p>
              Every child has many moods. Some days they want to race cars, some days they want to build, draw, dress up
              or just hug a teddy bear. Parents have many moods too, and many needs. That&apos;s why we brought
              everything together in one place: toys, baby essentials, kids&apos; fashion, school supplies and useful
              things for the home.
            </p>
            <p className="font-semibold text-ink">One mall. Every mood. Lots of smiles.</p>
          </div>
        </div>
      </section>

      <Section eyebrow="Our promise to you">
        <p>
          We won&apos;t call ourselves Pakistan&apos;s No. 1 store. We let our customers decide that.{" "}
          <Link href="/reviews" className="font-semibold text-brand underline-offset-2 hover:underline">
            Read what they say
          </Link>
          .
        </p>
        <p>
          What we can tell you is this: parents and families across Pakistan trust Masti Mall because we keep our
          promises. We choose quality products, describe them honestly, pack them with care, and stand by every order.
        </p>
        <p>
          When you shop with us, you aren&apos;t just buying a product. You&apos;re buying a birthday surprise, an Eid
          gift, a child&apos;s first bicycle, or a moment your family will remember. We know how much that matters, so we
          treat every order like it&apos;s going to our own home.
        </p>
      </Section>

      <Section eyebrow="What you'll find at Masti Mall">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SHELVES.map(([emoji, name, text]) => (
            <li key={name} className="flex gap-3 rounded-2xl bg-canvas p-4">
              <span className="text-2xl leading-none" aria-hidden="true">
                {emoji}
              </span>
              <span>
                <strong className="block font-display font-semibold leading-snug text-ink">{name}</strong>
                <span className="mt-1 block text-sm">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section eyebrow="Why families choose us">
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {REASONS.map(([emoji, name, text, href]) => (
            <li key={name} className="flex gap-3">
              <span aria-hidden="true">{emoji}</span>
              <span>
                {href ? (
                  <Link href={href} className="font-semibold text-brand underline-offset-2 hover:underline">
                    {name}
                  </Link>
                ) : (
                  <strong className="font-semibold text-ink">{name}</strong>
                )}
                {text ? ` – ${text}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Section eyebrow="From our family to yours">
          <p>
            Behind Masti Mall is a small Pakistani team who believe that childhood should be full of fun, learning and
            laughter, and that parents deserve a store they can count on.
          </p>
          <p>
            Whenever you visit Masti Mall, we want you to feel at ease. You can trust what you see, rely on what you
            order, and know that if anything goes wrong, we&apos;ll make it right.
          </p>
          <p className="font-semibold text-ink">Your smile is our success. Your trust is our biggest reward. 💛</p>
        </Section>
        <Section eyebrow="Our vision">
          <p>
            To become Pakistan&apos;s most trusted family store, where every parent can shop with confidence and every
            child finds something to love.
          </p>
          <p>Thank you for being part of the Masti Mall family.</p>
          <p className="font-semibold text-ink">Masti Mall – Many Moods, One Mall.</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 font-semibold text-white">
              Start shopping
            </Link>
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-5 font-semibold text-ink"
            >
              <MessageCircle size={17} aria-hidden="true" />
              Ask us on WhatsApp
            </a>
          </div>
        </Section>
      </div>
    </div>
  );
}
