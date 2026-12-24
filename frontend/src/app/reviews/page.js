import Image from "next/image";
import Link from "next/link";
import { ArrowDown, Banknote, MessageCircle, RefreshCcw, ShoppingBag, Truck } from "@/components/icons";
import { StoreReviews } from "@/components/reviews/StoreReviews";
import { getStoreReviews } from "@/lib/data";
import { SUPPORT_WHATSAPP_URL } from "@/lib/contact";

export const metadata = {
  title: "Customer Reviews",
  description:
    "Real reviews from parents who shop at Masti Mall. Shown as they are, low stars included.",
  alternates: { canonical: "/reviews" },
};

/** Only promises the store already makes on /about, /shipping and /returns. */
const PROMISES = [
  [Banknote, "Cash on delivery", null],
  [Truck, "Delivery all over Pakistan", "/shipping"],
  [RefreshCcw, "Exchange for damaged, faulty or wrong items", "/returns"],
  [MessageCircle, "Friendly WhatsApp help", SUPPORT_WHATSAPP_URL],
];

function PromiseChip({ icon: Icon, label, href }) {
  const body = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
        <Icon size={17} aria-hidden="true" />
      </span>
      <span className="text-sm font-semibold leading-snug text-ink">{label}</span>
    </>
  );
  const className = "flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-soft";
  if (!href) return <li className={className}>{body}</li>;
  const external = href.startsWith("http");
  return (
    <li>
      {external ? (
        <a href={href} target="_blank" rel="noreferrer" className={`${className} transition hover:-translate-y-0.5`}>
          {body}
        </a>
      ) : (
        <Link href={href} className={`${className} transition hover:-translate-y-0.5`}>
          {body}
        </Link>
      )}
    </li>
  );
}

export default async function ReviewsPage() {
  const store = await getStoreReviews();

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-3 py-6 sm:gap-10 sm:px-6 sm:py-10">
      <section className="relative overflow-hidden rounded-card bg-white shadow-soft">
        <div className="grid grid-cols-1 items-center lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="relative z-10 p-5 sm:p-8 lg:py-12 lg:pl-12 lg:pr-4">
            <p className="inline-flex items-center gap-2 rounded-full bg-blush px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#be185d]">
              <span aria-hidden="true">💛</span>
              Reviews
            </p>
            <h1 className="mt-4 font-display text-[2.1rem] font-semibold leading-[1.1] text-balance text-ink sm:text-5xl">
              Don&apos;t take our word for it.{" "}
              <span className="bg-[linear-gradient(transparent_62%,#fde68a_62%)]">Ask the parents.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink/75 sm:text-lg">
              Here is what families say about the toys they bought from Masti Mall. We show every review as it
              is, the happy ones and the not-so-happy ones.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#reviews"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-white shadow-press transition hover:-translate-y-0.5"
              >
                Read the reviews
                <ArrowDown size={17} aria-hidden="true" />
              </a>
              <Link
                href="/toys"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-ink px-6 font-semibold text-ink transition hover:bg-ink hover:text-white"
              >
                <ShoppingBag size={17} aria-hidden="true" />
                Shop toys
              </Link>
            </div>
          </div>
          <div className="relative aspect-[6/5] w-full lg:aspect-auto lg:h-full lg:min-h-[30rem]">
            <Image
              src="/reviews/hero.webp"
              alt="Masti Mall toys surrounded by five-star review bubbles and hearts"
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover object-center"
            />
          </div>
        </div>
      </section>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="What every order comes with">
        {PROMISES.map(([icon, label, href]) => (
          <PromiseChip key={label} icon={icon} label={label} href={href} />
        ))}
      </ul>

      <div id="reviews" className="grid min-w-0 scroll-mt-44 grid-cols-1 gap-6 sm:gap-10">
        <StoreReviews initial={store} />
      </div>

      <section className="grid items-center gap-5 rounded-card bg-[linear-gradient(120deg,#4f46e5,#7c3aed_55%,#db2777)] p-6 text-white sm:p-10 md:grid-cols-[1fr_auto]">
        <div>
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">Bought something from us?</h2>
          <p className="mt-2 max-w-xl text-white/85">
            Your review helps another parent choose the right gift. Leave it on the toy&apos;s page, or just tell
            us on WhatsApp. Something not right? Tell us and we&apos;ll make it right.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/toys"
            className="inline-flex min-h-12 items-center rounded-full bg-sun px-6 font-semibold text-ink transition hover:-translate-y-0.5"
          >
            Find your toy
          </Link>
          <a
            href={SUPPORT_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-white/70 px-6 font-semibold text-white"
          >
            <MessageCircle size={17} aria-hidden="true" />
            WhatsApp us
          </a>
        </div>
      </section>
    </div>
  );
}
