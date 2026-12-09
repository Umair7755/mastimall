import Link from "next/link";
import { ToyImage } from "@/components/product/ToyImage";
import { cn } from "@/lib/cn";

export function PictureTile({
  href,
  title,
  text,
  image,
  emoji = "",
  color = "#EEF0FF",
  shape = "rounded",
  onClick,
  className,
}) {
  const mediaClass =
    shape === "circle"
      ? "aspect-square overflow-hidden rounded-full shadow-soft"
      : "aspect-square overflow-hidden rounded-card shadow-soft";

  return (
    <Link
      href={href}
      prefetch={false}
      onClick={onClick}
      className={cn("group flex min-w-[118px] flex-col gap-3", className)}
    >
      <span
        className={cn("relative block transition duration-300 group-hover:-translate-y-1", mediaClass)}
        style={{ backgroundColor: color }}
      >
        {image ? (
          <>
            <ToyImage
              src={image}
              alt=""
              sizes="(min-width: 1024px) 200px, 45vw"
              className="object-contain p-3 transition-transform duration-300 group-active:scale-95 lg:p-5 lg:group-hover:scale-110"
            />
            {emoji ? (
              <span
                aria-hidden="true"
                className="absolute bottom-1 right-1 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-base shadow-sm ring-1 ring-black/5 sm:h-8 sm:w-8 sm:text-lg"
              >
                {emoji}
              </span>
            ) : null}
          </>
        ) : emoji ? (
          <span className="grid h-full place-items-center text-4xl sm:text-5xl" aria-hidden="true">
            {emoji}
          </span>
        ) : (
          <span className="grid h-full place-items-center px-3 text-center font-display text-2xl">{title}</span>
        )}
      </span>
      <span className="text-center">
        <span className="block font-display text-lg leading-tight">
          {emoji ? <span className="mr-1" aria-hidden="true">{emoji}</span> : null}
          {title}
        </span>
        {text ? <span className="mt-1 block text-sm text-ink-muted">{text}</span> : null}
      </span>
    </Link>
  );
}
