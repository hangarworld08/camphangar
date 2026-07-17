import { StandingRow } from "@/lib/types";

export function StandingsTable({ groupName, standings }: { groupName: string; standings: StandingRow[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="font-display text-lg font-semibold gold-text">Grupo {groupName}</span>
        <span className="text-xs text-text-dim uppercase tracking-wider">Classificação</span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-text-dim text-xs uppercase">
            <th className="text-left px-4 py-2 font-medium">Jogador</th>
            <th className="px-2 py-2 font-medium">P</th>
            <th className="px-2 py-2 font-medium">V</th>
            <th className="px-2 py-2 font-medium">E</th>
            <th className="px-2 py-2 font-medium">D</th>
            <th className="px-2 py-2 font-medium">SG</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s, i) => (
            <tr
              key={s.player_id}
              className={`border-t border-border/60 ${i < 2 ? "bg-gold/5" : ""}`}
            >
              <td className="px-4 py-2 flex items-center gap-2">
                {i < 2 && <span className="h-1.5 w-1.5 rounded-full bg-gold shrink-0" />}
                <span className={i < 2 ? "text-text font-medium" : "text-text-dim"}>{s.name}</span>
              </td>
              <td className="px-2 py-2 text-center font-semibold">{s.points}</td>
              <td className="px-2 py-2 text-center text-text-dim">{s.wins}</td>
              <td className="px-2 py-2 text-center text-text-dim">{s.draws}</td>
              <td className="px-2 py-2 text-center text-text-dim">{s.losses}</td>
              <td className="px-2 py-2 text-center text-text-dim">{s.goal_diff > 0 ? `+${s.goal_diff}` : s.goal_diff}</td>
            </tr>
          ))}
          {standings.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-4 text-center text-text-dim text-xs">
                Ainda sem jogos concluídos.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
