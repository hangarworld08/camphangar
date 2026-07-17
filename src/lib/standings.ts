import { GroupMatch, Player, StandingRow } from "@/lib/types";

export function computeStandings(matches: GroupMatch[], players: Player[]): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  const ensure = (id: string) => {
    if (!rows.has(id)) {
      const p = players.find((pl) => pl.id === id);
      rows.set(id, {
        player_id: id,
        name: p?.name ?? "?",
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goals_for: 0,
        goals_against: 0,
        goal_diff: 0,
        played: 0,
      });
    }
    return rows.get(id)!;
  };

  for (const m of matches) {
    if (!m.player1_id || !m.player2_id) continue;
    if (m.status !== "done" && m.status !== "wo") continue;
    const r1 = ensure(m.player1_id);
    const r2 = ensure(m.player2_id);

    if (m.status === "wo") {
      r1.played++;
      r2.played++;
      if (m.wo_winner_id === m.player1_id) {
        r1.points += 3;
        r1.wins++;
        r2.losses++;
        r1.goals_for += 2;
        r2.goals_against += 2;
      } else if (m.wo_winner_id === m.player2_id) {
        r2.points += 3;
        r2.wins++;
        r1.losses++;
        r2.goals_for += 2;
        r1.goals_against += 2;
      }
      continue;
    }

    const s1 = m.score1 ?? 0;
    const s2 = m.score2 ?? 0;
    r1.played++;
    r2.played++;
    r1.goals_for += s1;
    r1.goals_against += s2;
    r2.goals_for += s2;
    r2.goals_against += s1;
    if (s1 > s2) {
      r1.points += 3;
      r1.wins++;
      r2.losses++;
    } else if (s2 > s1) {
      r2.points += 3;
      r2.wins++;
      r1.losses++;
    } else {
      r1.points += 1;
      r2.points += 1;
      r1.draws++;
      r2.draws++;
    }
  }

  const list = Array.from(rows.values()).map((r) => ({ ...r, goal_diff: r.goals_for - r.goals_against }));

  list.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goal_diff !== a.goal_diff) return b.goal_diff - a.goal_diff;
    if (b.goals_for !== a.goals_for) return b.goals_for - a.goals_for;
    const direct = matches.find(
      (m) =>
        ((m.player1_id === a.player_id && m.player2_id === b.player_id) ||
          (m.player1_id === b.player_id && m.player2_id === a.player_id)) &&
        (m.status === "done" || m.status === "wo")
    );
    if (direct) {
      const aIsP1 = direct.player1_id === a.player_id;
      const s1 =
        direct.status === "wo"
          ? direct.wo_winner_id === a.player_id
            ? 1
            : 0
          : aIsP1
          ? direct.score1 ?? 0
          : direct.score2 ?? 0;
      const s2 =
        direct.status === "wo"
          ? direct.wo_winner_id === b.player_id
            ? 1
            : 0
          : aIsP1
          ? direct.score2 ?? 0
          : direct.score1 ?? 0;
      if (s1 !== s2) return s2 - s1;
    }
    return 0;
  });

  return list;
}
