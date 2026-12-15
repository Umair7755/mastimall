import { PlayHub } from "@/components/games/PlayHub";

export const metadata = {
  title: "Play & Earn",
  description:
    "Free kids' games at Masti Mall: Tank Blast and Sky Patrol. Clear a stage, win Rs 20 store credit and save on toys.",
  alternates: { canonical: "/play" },
};

export default function PlayPage() {
  return <PlayHub />;
}
