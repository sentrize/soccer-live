"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useTeams, useGroups } from "@/lib/data/hooks";
import { useBroadcastData } from "@/lib/data/useBroadcastData";
import { getSquad } from "@/lib/data/seed/players";
import { GlassPanel, Flag, TeamCrest, Kicker, FormDots } from "@/components/ui";
import { cn } from "@/lib/utils";

/** /team/[id] profile — crest, coach, group standing, full squad. */
export function TeamProfile({ id }: { id: string }) {
  useBroadcastData();
  const teams = useTeams();
  const groups = useGroups();

  const team = teams.find((t) => t.id === id);
  if (!team) {
    return (
      <div className="fixed inset-0 overflow-y-auto bg-base p-2xl">
        <Link href="/" className="glass-chip inline-flex items-center gap-sm px-4 py-2 text-caption uppercase tracking-widest text-ink-mute hover:text-gold">
          <ArrowLeft size={16} /> Back
        </Link>
        <div className="mt-16 text-center text-h3 text-ink-mute">Team not found.</div>
      </div>
    );
  }

  const squad = getSquad(id);
  const standingRow = groups
    .flatMap((g) => g.rows.map((r) => ({ ...r, group: g.group })))
    .find((r) => r.teamId === id);

  const byPos = (pos: string) => squad.filter((p) => p.position === pos);

  return (
    <div className="fixed inset-0 overflow-y-auto bg-base bg-[image:var(--bg-mesh)] p-2xl">
      <Link href="/" className="glass-chip inline-flex items-center gap-sm px-4 py-2 text-caption uppercase tracking-widest text-ink-mute transition-colors hover:text-gold">
        <ArrowLeft size={16} /> Back to broadcast
      </Link>

      <div className="mx-auto mt-6 flex max-w-[1600px] flex-col gap-lg">
        {/* header */}
        <GlassPanel
          variant="heavy"
          className="flex items-center gap-xl p-xl"
          style={{
            background: `linear-gradient(120deg, ${team.primaryColor}33, transparent 60%)`,
          }}
        >
          <Flag team={team} size={120} rounded />
          <div className="flex-1">
            <Kicker color="gold">{team.confederation} · FIFA #{team.fifaRanking ?? "—"}</Kicker>
            <h1 className="font-display text-display-1 uppercase text-ink">{team.name}</h1>
            <p className="text-body-lg text-ink-mute">Coach: {team.coach ?? "—"}</p>
          </div>
          <TeamCrest team={team} size={100} />
        </GlassPanel>

        {/* group standing */}
        {standingRow && (
          <GlassPanel className="flex items-center justify-between p-lg">
            <Kicker color="blue">{standingRow.group}</Kicker>
            <div className="flex items-center gap-xl text-stat tabular text-ink-soft">
              <span>P {standingRow.played}</span>
              <span>W {standingRow.won}</span>
              <span>D {standingRow.draw}</span>
              <span>L {standingRow.lost}</span>
              <span className="text-gold">PTS {standingRow.points}</span>
            </div>
            <FormDots form={standingRow.form} />
          </GlassPanel>
        )}

        {/* squad */}
        <div className="grid grid-cols-4 gap-lg">
          {(["GK", "DF", "MF", "FW"] as const).map((pos) => (
            <GlassPanel key={pos} className="p-lg">
              <Kicker color="silver">
                {{ GK: "Goalkeepers", DF: "Defenders", MF: "Midfielders", FW: "Forwards" }[pos]}
              </Kicker>
              <ul className="mt-md space-y-2">
                {byPos(pos).map((p) => (
                  <li
                    key={p.id}
                    className={cn(
                      "flex items-center gap-sm text-body text-ink-soft",
                      p.rating && p.rating >= 8 && "text-gold",
                    )}
                  >
                    <span className="w-8 text-right font-stat tabular text-ink-mute">{p.number}</span>
                    <span className="flex-1 truncate">{p.name}</span>
                    {p.rating != null && (
                      <span className="font-stat tabular text-caption text-ink-mute">
                        {p.rating.toFixed(1)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </GlassPanel>
          ))}
        </div>
      </div>
    </div>
  );
}
