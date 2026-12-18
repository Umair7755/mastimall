import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GameScreen } from "@/components/games/GameScreen";
import { GAMES, GAME_LIST } from "@/components/games/rules";

export function generateStaticParams() {
  return GAME_LIST.map((game) => ({ game: game.slug }));
}

export async function generateMetadata({ params }) {
  const { game } = await params;
  const match = GAMES[game];
  if (!match) return { title: "Games" };
  return {
    title: `${match.title} · Play & Earn`,
    description: `${match.tagline} Free to play at Masti Mall. Clear a stage to win Rs 10 store credit.`,
    alternates: { canonical: `/play/${game}` },
  };
}

async function GameContent({ params }) {
  const { game } = await params;
  if (!GAMES[game]) notFound();
  return <GameScreen key={game} slug={game} />;
}

function GameSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-3 pt-14 sm:px-4">
      <div className="skeleton mx-auto aspect-[450/700] w-full max-w-[min(100%,calc((100svh-200px)*0.643))] rounded-[28px] lg:mx-0 lg:max-w-[min(100%,calc((100svh-270px)*0.643))]" />
    </div>
  );
}

export default function GamePage({ params }) {
  return (
    <Suspense fallback={<GameSkeleton />}>
      <GameContent params={params} />
    </Suspense>
  );
}
