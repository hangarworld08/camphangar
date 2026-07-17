import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { advanceAfterBracketMatch, recomputeSchedule } from "@/lib/tournament";

type Body = {
  kind: "group" | "bracket";
  id: string;
  action: "start" | "goal" | "set-score" | "confirm" | "wo" | "edit";
  side?: 1 | 2;
  score1?: number;
  score2?: number;
  status?: string;
  wo_winner_id?: string;
};

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as Body;
  const { kind, id, action } = body;
  if (!kind || !id || !action) {
    return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  }

  const admin = createAdminClient();
  const table = kind === "group" ? "group_matches" : "bracket_matches";

  const { data: match, error: fetchErr } = await admin.from(table).select("*").eq("id", id).single();
  if (fetchErr || !match) return NextResponse.json({ error: "Partida não encontrada." }, { status: 404 });

  switch (action) {
    case "start": {
      await admin.from(table).update({ status: "live", started_at: new Date().toISOString() }).eq("id", id);
      break;
    }

    case "goal": {
      if (body.side !== 1 && body.side !== 2) {
        return NextResponse.json({ error: "Informe o lado do gol." }, { status: 400 });
      }
      const field = body.side === 1 ? "score1" : "score2";
      const current = (match[field] as number) ?? 0;
      const newScore = current + 1;
      await admin.from(table).update({ [field]: newScore }).eq("id", id);

      const scorerId = body.side === 1 ? match.player1_id : match.player2_id;
      let scorerName = "Jogador";
      if (scorerId) {
        const { data: p } = await admin.from("players").select("name").eq("id", scorerId).single();
        scorerName = p?.name ?? scorerName;
      }
      await admin.from("goal_events").insert({
        match_type: kind,
        match_id: id,
        player_id: scorerId,
        player_name: scorerName,
      });
      break;
    }

    case "set-score": {
      await admin
        .from(table)
        .update({ score1: body.score1 ?? match.score1, score2: body.score2 ?? match.score2 })
        .eq("id", id);
      break;
    }

    case "confirm": {
      await admin
        .from(table)
        .update({
          score1: body.score1 ?? match.score1 ?? 0,
          score2: body.score2 ?? match.score2 ?? 0,
          status: "done",
          ended_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (kind === "bracket") await advanceAfterBracketMatch(admin, id);
      break;
    }

    case "wo": {
      if (!body.wo_winner_id) {
        return NextResponse.json({ error: "Informe o vencedor do W.O." }, { status: 400 });
      }
      const winnerIsP1 = body.wo_winner_id === match.player1_id;
      await admin
        .from(table)
        .update({
          status: "wo",
          wo_winner_id: body.wo_winner_id,
          score1: winnerIsP1 ? 2 : 0,
          score2: winnerIsP1 ? 0 : 2,
          ended_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (kind === "bracket") await advanceAfterBracketMatch(admin, id);
      break;
    }

    case "edit": {
      // Correção manual do organizador (placar/status já concluídos)
      const patch: Record<string, unknown> = {};
      if (body.score1 !== undefined) patch.score1 = body.score1;
      if (body.score2 !== undefined) patch.score2 = body.score2;
      if (body.status !== undefined) patch.status = body.status;
      await admin.from(table).update(patch).eq("id", id);
      break;
    }
  }

  await recomputeSchedule(admin);
  return NextResponse.json({ ok: true });
}
