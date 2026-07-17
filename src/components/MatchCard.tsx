import { formatTime } from "@/components/Clock";
import { MatchStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: MatchStatus }) {
  if (status === "live") {
    return (
      <span className="flex items-center gap-1.5 text-live text-xs font-semibold uppercase tracking-wider">
        <span className="h-2 w-2 rounded-full bg-live animate-pulse-live" /> Ao vivo
      </span>
    );
  }
  if (status === "done" || status === "wo") {
    return <span className="text-xs font-semibold uppercase tracking-wider text-win">Encerrado</span>;
  }
  return <span className="text-xs font-semibold uppercase tracking-wider text-text-dim">Agendado</span>;
}

export function MatchCard({
  label,
  player1,
  player2,
  score1,
  score2,
  status,
  station,
  scheduledAt,
}: {
  label: string;
  player1: string;
  player2: string;
  score1: number | null;
  score2: number | null;
  status: MatchStatus;
  station: number | null;
  scheduledAt: string | null;
}) {
  const winner1 = (status === "done" || status === "wo") && (score1 ?? 0) > (score2 ?? 0);
  const winner2 = (status === "done" || status === "wo") && (score2 ?? 0) > (score1 ?? 0);

  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-text-dim uppercase tracking-wider">{label}</span>
        <div className="flex items-center gap-3">
          {station && (
            <span className="text-xs font-medium text-gold-soft bg-gold/10 px-2 py-0.5 rounded-full">
              PS{station}
            </span>
          )}
          <StatusBadge status={status} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className={`truncate font-display text-lg ${winner1 ? "text-gold font-semibold" : "text-text"}`}>
          {player1}
        </span>
        <span className="font-display text-2xl font-bold tabular-nums shrink-0 min-w-[2ch] text-center">
          {score1 ?? "-"}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className={`truncate font-display text-lg ${winner2 ? "text-gold font-semibold" : "text-text"}`}>
          {player2}
        </span>
        <span className="font-display text-2xl font-bold tabular-nums shrink-0 min-w-[2ch] text-center">
          {score2 ?? "-"}
        </span>
      </div>

      {status === "scheduled" && (
        <div className="text-xs text-text-dim">Previsto para {formatTime(scheduledAt)}</div>
      )}
    </div>
  );
}
