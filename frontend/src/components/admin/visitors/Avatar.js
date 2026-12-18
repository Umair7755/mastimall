import { cn } from "@/lib/cn";

/** Google photo when we have one, else the first letter of their name. */
export function Avatar({ v, size = "h-10 w-10" }) {
  if (v.avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={v.avatar} alt="" referrerPolicy="no-referrer" className={cn(size, "shrink-0 rounded-full object-cover")} />;
  }
  const letter = (v.name || "").trim().charAt(0).toUpperCase();
  return (
    <span className={cn(size, "grid shrink-0 place-items-center rounded-full text-sm font-bold", letter ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-400")}>
      {letter || "?"}
    </span>
  );
}
