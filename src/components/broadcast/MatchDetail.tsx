"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useMatch } from "@/lib/data/hooks";
import { useBroadcastData } from "@/lib/data/useBroadcastData";
import { LiveMatchCard } from "./LiveMatchCard";
import { StatsSpotlight } from "./StatsSpotlight";

/** /match/[id] detail — live card + full stats. Scrollable (non-kiosk). */
export function MatchDetail({ id }: { id: string }) {
  useBroadcastData();
  const match = useMatch(id);

  return (
    <div className="fixed inset-0 overflow-y-auto bg-base bg-[image:var(--bg-mesh)] p-2xl">
      <Link
        href="/"
        className="glass-chip inline-flex items-center gap-sm px-4 py-2 text-caption uppercase tracking-widest text-ink-mute transition-colors hover:text-gold"
      >
        <ArrowLeft size={16} /> Back to broadcast
      </Link>

      {!match ? (
        <div className="mt-16 text-center text-h3 text-ink-mute">Match not found.</div>
      ) : (
        <div className="mx-auto mt-6 flex max-w-[1600px] flex-col gap-lg">
          <LiveMatchCard match={match} featured />
          <StatsSpotlight match={match} />
        </div>
      )}
    </div>
  );
}
