import Link from "next/link";
import { ToyImage } from "@/components/product/ToyImage";
import { cn } from "@/lib/cn";
import { isPhoto } from "@/lib/paths";

export function PictureTile({
  href,
  title,
  text,
  image,
  emoji = "",
  color = "#EEF0FF",
  shape = "rounded",
  compact = false,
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
      className={cn("group flex flex-col", compact ? "min-w-0 gap-1.5" : "min-w-[118px] gap-3", className)}
    >
      <span
        className={cn("relative block transition duration-300 group-hover:-translate-y-1", compact && "mx-auto w-16", mediaClass)}
        style={{ backgroundColor: color }}
      >
        {image ? (
          <>
            <ToyImage
              src={image}
              alt=""
              sizes={compact ? "64px" : "(min-width: 1024px) 200px, 45vw"}
              className={cn(
                "transition-transform duration-300 group-active:scale-95 lg:group-hover:scale-110",
                isPhoto(image) ? "object-cover" : cn("object-contain", compact ? "p-2" : "p-3 lg:p-5")
              )}
            />
            {emoji && !compact ? (
              <span
                aria-hidden="true"
                className="absolute bottom-1 right-1 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-base shadow-sm ring-1 ring-black/5 sm:h-8 sm:w-8 sm:text-lg"
              >
                {emoji}
              </span>
            ) : null}
          </>
        ) : emoji ? (
          <span className={cn("grid h-full place-items-center", compact ? "text-3xl" : "text-4xl sm:text-5xl")} aria-hidden="true">
            {emoji}
          </span>
        ) : (
          <span className="grid h-full place-items-center px-3 text-center font-display text-2xl">
            {compact ? title?.slice(0, 1) : title}
          </span>
        )}
      </span>
      <span className="text-center">
        <span className={cn("block font-display leading-tight", compact ? "text-[13px]" : "text-lg")}>
          {emoji && !compact ? <span className="mr-1" aria-hidden="true">{emoji}</span> : null}
          {title}
        </span>
        {text ? <span className="mt-1 block text-sm text-ink-muted">{text}</span> : null}
      </span>
    </Link>
  );
}
