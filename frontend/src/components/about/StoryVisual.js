import Image from "next/image";
import { cn } from "@/lib/cn";

const MOODS = ["🚗", "🧸", "🎨", "🧩", "👶", "🏠"];

/**
 * The "Our story" picture. Put the photo at public/brand/our-story.jpg (or .jpeg/.png/.webp) and
 * rebuild: next.config.mjs finds it and it replaces the brand panel here and on /about.
 */
export function StoryVisual({ className, sizes = "(min-width: 1024px) 40vw, 100vw", priority = false }) {
  const photo = process.env.OUR_STORY_PHOTO;
  if (photo) {
    return (
      <div className={cn("relative overflow-hidden rounded-card bg-brand-soft shadow-soft", className)}>
        <Image
          src={photo}
          alt="Masti Mall, our story"
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover object-[50%_25%]"
        />
      </div>
    );
  }
  return (
    <div
      className={cn(
        "relative grid place-items-center overflow-hidden rounded-card bg-gradient-to-br from-[#eef0ff] via-[#fff7ec] to-[#ffe4ec] shadow-soft",
        className
      )}
    >
      <div className="grid w-full grid-cols-1 justify-items-center gap-5 p-4 sm:p-6">
        {/* The still logo: the animated one rewrites its own markup before React has loaded this part of the page. */}
        <Image src="/brand/masti-mall-logo.png" alt="Masti Mall" width={760} height={296} className="h-auto w-[min(20rem,88%)]" />
        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2" aria-hidden="true">
          {MOODS.map((mood) => (
            <span key={mood} className="grid h-9 w-9 place-items-center rounded-full bg-white text-lg shadow-soft sm:h-10 sm:w-10">
              {mood}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
