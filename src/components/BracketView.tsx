import { BracketMatch, BracketPhase, Player } from "@/lib/types";
import { BRACKET_PHASE_LABEL, playerName } from "@/lib/display";
import { MatchCard } from "@/components/MatchCard";

const ORDER: BracketPhase[] = ["r16", "qf", "sf", "third", "final"];

export function BracketView({ matches, players }: { matches: BracketMatch[]; players: Player[] }) {
  if (matches.length === 0) {
    return (
      <div className="card p-8 text-center text-text-dim">
        O mata-mata ainda não foi gerado. Ele aparece aqui assim que a fase de grupos terminar.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {ORDER.map((phase) => {
        const rows = matches.filter((m) => m.phase === phase).sort((a, b) => a.slot - b.slot);
        if (rows.length === 0) return null;
        const emphasize = phase === "sf" || phase === "final";
        return (
          <div key={phase} className="flex flex-col gap-3">
            <h3 className={`font-display uppercase tracking-widest ${emphasize ? "text-2xl gold-text" : "text-sm text-text-dim"}`}>
              {BRACKET_PHASE_LABEL[phase]}
            </h3>
            <div className={`grid gap-4 ${emphasize ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-4"}`}>
              {rows.map((m) => (
                <div key={m.id} className={emphasize ? "scale-[1.02]" : ""}>
                  <MatchCard
                    label={`Jogo ${m.slot}`}
                    player1={playerName(players, m.player1_id)}
                    player2={playerName(players, m.player2_id)}
                    score1={m.score1}
                    score2={m.score2}
                    status={m.status}
                    station={m.station}
                    scheduledAt={m.scheduled_at}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
