import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BracketMatch,
  BracketPhase,
  GroupMatch,
  Player,
  SETUP_MINUTES,
  slotDuration,
} from "@/lib/types";
import { computeStandings } from "@/lib/standings";

export { computeStandings };

const GROUP_NAMES = ["A", "B", "C", "D", "E", "F", "G", "H"];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// -----------------------------------------------------------------------
// 1) Sorteio dos grupos + geração dos jogos da fase de grupos
// -----------------------------------------------------------------------
export async function drawGroupsAndMatches(admin: SupabaseClient) {
  const { data: activePlayers, error: pErr } = await admin
    .from("players")
    .select("*")
    .eq("status", "active");
  if (pErr) throw pErr;
  if (!activePlayers || activePlayers.length !== 32) {
    throw new Error(
      `São necessários exatamente 32 jogadores ativos para sortear (há ${activePlayers?.length ?? 0}).`
    );
  }

  // limpa sorteio anterior (idempotente, útil se o organizador refizer)
  await admin.from("group_matches").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("bracket_matches").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("players").update({ group_id: null }).neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("groups").delete().neq("id", "00000000-0000-0000-0000-000000000000");

  const shuffled = shuffle(activePlayers as Player[]);

  const groupsToInsert = GROUP_NAMES.map((name) => ({ name }));
  const { data: createdGroups, error: gErr } = await admin
    .from("groups")
    .insert(groupsToInsert)
    .select("*");
  if (gErr) throw gErr;

  const allMatchesToInsert: Partial<GroupMatch>[] = [];

  for (let g = 0; g < 8; g++) {
    const group = createdGroups!.find((gr) => gr.name === GROUP_NAMES[g])!;
    const members = shuffled.slice(g * 4, g * 4 + 4); // 4 jogadores
    await admin
      .from("players")
      .update({ group_id: group.id })
      .in("id", members.map((m) => m.id));

    // Ciclo: cada jogador enfrenta exatamente 2 adversários, sem repetir.
    // (p0,p1) (p1,p2) (p2,p3) (p3,p0)
    const pairs: [Player, Player][] = [
      [members[0], members[1]],
      [members[1], members[2]],
      [members[2], members[3]],
      [members[3], members[0]],
    ];

    for (const [p1, p2] of pairs) {
      allMatchesToInsert.push({
        group_id: group.id,
        player1_id: p1.id,
        player2_id: p2.id,
        status: "scheduled",
        duration_minutes: slotDuration("group"),
      });
    }
  }

  // Embaralha a ordem geral dos 32 jogos para intercalar os grupos no telão,
  // depois distribui em 2 estações (PS5) e numera a fila de cada uma.
  const order = shuffle(allMatchesToInsert);
  order.forEach((m, i) => {
    m.station = (i % 2) + 1;
    m.order_in_station = Math.floor(i / 2) + 1;
  });

  const { error: mErr } = await admin.from("group_matches").insert(order);
  if (mErr) throw mErr;

  await admin.from("settings").update({ phase: "groups" }).eq("id", 1);
  await recomputeSchedule(admin);
}

// -----------------------------------------------------------------------
// 2) Motor de cronograma reativo
//    Cada estação (PS5) tem uma fila (order_in_station). O horário previsto
//    de um jogo = horário real de término do jogo anterior na mesma estação
//    (ou, se o anterior ainda não terminou, horário previsto + duração dele).
// -----------------------------------------------------------------------
export async function recomputeSchedule(admin: SupabaseClient) {
  const { data: settings } = await admin.from("settings").select("*").eq("id", 1).single();
  if (!settings?.champ_start_time) return;

  const baseline = new Date(settings.champ_start_time).getTime() + SETUP_MINUTES * 60_000;

  const { data: groupMatches } = await admin
    .from("group_matches")
    .select("*")
    .not("station", "is", null)
    .order("station", { ascending: true })
    .order("order_in_station", { ascending: true });

  const { data: bracketMatches } = await admin
    .from("bracket_matches")
    .select("*")
    .not("station", "is", null)
    .order("station", { ascending: true })
    .order("order_in_station", { ascending: true });

  type Row = (GroupMatch | BracketMatch) & { __kind: "group" | "bracket" };
  const all: Row[] = [
    ...((groupMatches ?? []) as GroupMatch[]).map((m) => ({ ...m, __kind: "group" as const })),
    ...((bracketMatches ?? []) as BracketMatch[]).map((m) => ({ ...m, __kind: "bracket" as const })),
  ];

  const cursors: Record<number, number> = { 1: baseline, 2: baseline };
  const groupUpdates: { id: string; scheduled_at: string }[] = [];
  const bracketUpdates: { id: string; scheduled_at: string }[] = [];

  // agrupa por estação e ordena pela fila
  for (const station of [1, 2]) {
    const queue = all
      .filter((m) => m.station === station)
      .sort((a, b) => (a.order_in_station ?? 0) - (b.order_in_station ?? 0));

    let cursor = baseline;
    for (const m of queue) {
      const predictedStart = cursor;
      if (m.status === "done" || m.status === "wo") {
        // já aconteceu: usa o horário real de término como próximo cursor
        cursor = m.ended_at ? new Date(m.ended_at).getTime() : cursor + m.duration_minutes * 60_000;
      } else {
        const iso = new Date(predictedStart).toISOString();
        if (m.__kind === "group") groupUpdates.push({ id: m.id, scheduled_at: iso });
        else bracketUpdates.push({ id: m.id, scheduled_at: iso });
        cursor = predictedStart + m.duration_minutes * 60_000;
      }
    }
    cursors[station] = cursor;
  }

  for (const u of groupUpdates) {
    await admin.from("group_matches").update({ scheduled_at: u.scheduled_at }).eq("id", u.id);
  }
  for (const u of bracketUpdates) {
    await admin.from("bracket_matches").update({ scheduled_at: u.scheduled_at }).eq("id", u.id);
  }
}

// -----------------------------------------------------------------------
// 4) Geração da chave de mata-mata (cruzamento fixo estilo Copa do Mundo)
// -----------------------------------------------------------------------
const R16_CROSSING: [number, "1" | "2", number, "1" | "2"][] = [
  [0, "1", 1, "2"], // 1A x 2B
  [2, "1", 3, "2"], // 1C x 2D
  [4, "1", 5, "2"], // 1E x 2F
  [6, "1", 7, "2"], // 1G x 2H
  [1, "1", 0, "2"], // 1B x 2A
  [3, "1", 2, "2"], // 1D x 2C
  [5, "1", 4, "2"], // 1F x 2E
  [7, "1", 6, "2"], // 1H x 2G
];

export async function generateBracket(admin: SupabaseClient) {
  const { data: groups } = await admin.from("groups").select("*").order("name", { ascending: true });
  const { data: players } = await admin.from("players").select("*");
  const { data: groupMatches } = await admin.from("group_matches").select("*");
  if (!groups || groups.length !== 8) throw new Error("Grupos não encontrados.");

  const undone = (groupMatches ?? []).filter((m: GroupMatch) => m.status !== "done" && m.status !== "wo");
  if (undone.length > 0) {
    throw new Error("Ainda há jogos da fase de grupos não concluídos.");
  }

  const qualifiers: string[][] = groups.map((g) => {
    const gm = (groupMatches as GroupMatch[]).filter((m) => m.group_id === g.id);
    const standing = computeStandings(gm, players as Player[]);
    return [standing[0]?.player_id, standing[1]?.player_id];
  });

  // Cria os 8 jogos das oitavas
  const r16Rows: Partial<BracketMatch>[] = R16_CROSSING.map(([gi1, pos1, gi2, pos2], idx) => ({
    phase: "r16",
    slot: idx + 1,
    player1_id: qualifiers[gi1][pos1 === "1" ? 0 : 1],
    player2_id: qualifiers[gi2][pos2 === "1" ? 0 : 1],
    status: "scheduled",
    duration_minutes: slotDuration("r16"),
  }));
  const { data: r16Created, error: r16Err } = await admin.from("bracket_matches").insert(r16Rows).select("*");
  if (r16Err) throw r16Err;

  // Cria QF, SF, Final e 3º lugar como placeholders (sem jogadores ainda)
  const qfRows: Partial<BracketMatch>[] = Array.from({ length: 4 }, (_, i) => ({
    phase: "qf",
    slot: i + 1,
    status: "pending",
    duration_minutes: slotDuration("qf"),
  }));
  const { data: qfCreated, error: qfErr } = await admin.from("bracket_matches").insert(qfRows).select("*");
  if (qfErr) throw qfErr;

  const sfRows: Partial<BracketMatch>[] = Array.from({ length: 2 }, (_, i) => ({
    phase: "sf",
    slot: i + 1,
    status: "pending",
    duration_minutes: slotDuration("sf"),
  }));
  const { data: sfCreated, error: sfErr } = await admin.from("bracket_matches").insert(sfRows).select("*");
  if (sfErr) throw sfErr;

  const thirdRows: Partial<BracketMatch>[] = [
    { phase: "third", slot: 1, status: "pending", duration_minutes: slotDuration("third") },
  ];
  const { data: thirdCreated, error: thirdErr } = await admin.from("bracket_matches").insert(thirdRows).select("*");
  if (thirdErr) throw thirdErr;

  const finalRows: Partial<BracketMatch>[] = [
    { phase: "final", slot: 1, status: "pending", duration_minutes: slotDuration("final") },
  ];
  const { data: finalCreated, error: finalErr } = await admin.from("bracket_matches").insert(finalRows).select("*");
  if (finalErr) throw finalErr;

  // Liga os "feeds": vencedor de r16 M(2k-1)/M(2k) -> qf slot k ; etc.
  const link = async (
    sourceRows: BracketMatch[],
    targetRows: BracketMatch[],
    loserTargetRows?: BracketMatch[]
  ) => {
    for (let k = 0; k < targetRows.length; k++) {
      const a = sourceRows[k * 2];
      const b = sourceRows[k * 2 + 1];
      await admin.from("bracket_matches").update({ feeds_match_id: targetRows[k].id, feeds_slot: 1 }).eq("id", a.id);
      await admin.from("bracket_matches").update({ feeds_match_id: targetRows[k].id, feeds_slot: 2 }).eq("id", b.id);
      if (loserTargetRows && loserTargetRows[k]) {
        await admin
          .from("bracket_matches")
          .update({ loser_feeds_match_id: loserTargetRows[k].id, loser_feeds_slot: 1 })
          .eq("id", a.id);
        await admin
          .from("bracket_matches")
          .update({ loser_feeds_match_id: loserTargetRows[k].id, loser_feeds_slot: 2 })
          .eq("id", b.id);
      }
    }
  };

  await link(r16Created as BracketMatch[], qfCreated as BracketMatch[]);
  await link(qfCreated as BracketMatch[], sfCreated as BracketMatch[]);
  // Semifinais alimentam a final (vencedores) e a disputa de 3º (perdedores)
  await admin
    .from("bracket_matches")
    .update({ feeds_match_id: (finalCreated as BracketMatch[])[0].id, feeds_slot: 1, loser_feeds_match_id: (thirdCreated as BracketMatch[])[0].id, loser_feeds_slot: 1 })
    .eq("id", (sfCreated as BracketMatch[])[0].id);
  await admin
    .from("bracket_matches")
    .update({ feeds_match_id: (finalCreated as BracketMatch[])[0].id, feeds_slot: 2, loser_feeds_match_id: (thirdCreated as BracketMatch[])[0].id, loser_feeds_slot: 2 })
    .eq("id", (sfCreated as BracketMatch[])[0].id);

  // Estações/fila: continua a numeração a partir da fase de grupos, só para as oitavas
  // (as fases seguintes recebem estação/fila quando ficam prontas, em advanceAfterMatch)
  const { data: lastGroup } = await admin
    .from("group_matches")
    .select("station, order_in_station")
    .order("order_in_station", { ascending: false })
    .limit(2);
  const lastOrder: Record<number, number> = { 1: 0, 2: 0 };
  (lastGroup ?? []).forEach((m: { station: number; order_in_station: number }) => {
    lastOrder[m.station] = Math.max(lastOrder[m.station] ?? 0, m.order_in_station ?? 0);
  });

  const r16Shuffled = shuffle(r16Created as BracketMatch[]);
  for (let i = 0; i < r16Shuffled.length; i++) {
    const station = (i % 2) + 1;
    lastOrder[station] += 1;
    await admin
      .from("bracket_matches")
      .update({ station, order_in_station: lastOrder[station] })
      .eq("id", r16Shuffled[i].id);
  }

  await admin.from("settings").update({ phase: "r16" }).eq("id", 1);
  await recomputeSchedule(admin);
}

// -----------------------------------------------------------------------
// 5) Após confirmar um resultado do mata-mata: avança vencedor (e perdedor,
//    no caso das semis), agenda a próxima fase quando ela ficar completa,
//    e avança a fase geral do campeonato quando a fase atual termina.
// -----------------------------------------------------------------------
export async function advanceAfterBracketMatch(admin: SupabaseClient, matchId: string) {
  const { data: match } = await admin.from("bracket_matches").select("*").eq("id", matchId).single();
  if (!match) return;
  const m = match as BracketMatch;
  if (m.status !== "done" && m.status !== "wo") return;

  const winnerId =
    m.status === "wo" ? m.wo_winner_id : (m.score1 ?? 0) > (m.score2 ?? 0) ? m.player1_id : m.player2_id;
  const loserId = winnerId === m.player1_id ? m.player2_id : m.player1_id;

  if (winnerId && m.feeds_match_id && m.feeds_slot) {
    const field = m.feeds_slot === 1 ? "player1_id" : "player2_id";
    await admin.from("bracket_matches").update({ [field]: winnerId }).eq("id", m.feeds_match_id);
  }
  if (loserId && m.loser_feeds_match_id && m.loser_feeds_slot) {
    const field = m.loser_feeds_slot === 1 ? "player1_id" : "player2_id";
    await admin.from("bracket_matches").update({ [field]: loserId }).eq("id", m.loser_feeds_match_id);
  }
  if (loserId) {
    await admin.from("players").update({ status: "eliminated" }).eq("id", loserId);
  }

  // Ativa (status "scheduled" + estação/fila) qualquer partida da próxima fase
  // que já tenha os 2 jogadores definidos e ainda não tenha estação atribuída.
  const { data: pendingReady } = await admin
    .from("bracket_matches")
    .select("*")
    .in("status", ["pending"])
    .not("player1_id", "is", null)
    .not("player2_id", "is", null);

  if (pendingReady && pendingReady.length > 0) {
    const { data: lastRows } = await admin
      .from("bracket_matches")
      .select("station, order_in_station")
      .not("station", "is", null)
      .order("order_in_station", { ascending: false })
      .limit(2);
    const lastOrder: Record<number, number> = { 1: 0, 2: 0 };
    (lastRows ?? []).forEach((r: { station: number; order_in_station: number }) => {
      lastOrder[r.station] = Math.max(lastOrder[r.station] ?? 0, r.order_in_station ?? 0);
    });
    let i = 0;
    for (const row of pendingReady as BracketMatch[]) {
      const station = (i % 2) + 1;
      lastOrder[station] += 1;
      i++;
      await admin
        .from("bracket_matches")
        .update({ status: "scheduled", station, order_in_station: lastOrder[station] })
        .eq("id", row.id);
    }
  }

  // Avança a fase geral do campeonato quando todos os jogos da fase atual concluem.
  const { data: settings } = await admin.from("settings").select("*").eq("id", 1).single();
  const currentPhase = settings?.phase as BracketPhase | "groups" | "done";
  if (currentPhase === "r16" || currentPhase === "qf" || currentPhase === "sf") {
    const { data: sameP } = await admin.from("bracket_matches").select("status").eq("phase", currentPhase);
    const allDone = (sameP ?? []).every((r: { status: string }) => r.status === "done" || r.status === "wo");
    if (allDone) {
      const next = currentPhase === "r16" ? "qf" : currentPhase === "qf" ? "sf" : "final";
      await admin.from("settings").update({ phase: next }).eq("id", 1);
    }
  }
  if (currentPhase === "final") {
    const { data: fm } = await admin.from("bracket_matches").select("status").eq("phase", "final");
    const { data: tm } = await admin.from("bracket_matches").select("status").eq("phase", "third");
    const finalDone = (fm ?? []).every((r: { status: string }) => r.status === "done" || r.status === "wo");
    const thirdDone = (tm ?? []).every((r: { status: string }) => r.status === "done" || r.status === "wo");
    if (finalDone && thirdDone) {
      await admin.from("settings").update({ phase: "done" }).eq("id", 1);
    }
  }

  await recomputeSchedule(admin);
}

// -----------------------------------------------------------------------
// 6) Substituição de jogador (lista de espera)
// -----------------------------------------------------------------------
export async function substitutePlayer(admin: SupabaseClient, oldPlayerId: string, newName: string) {
  const { data: oldPlayer } = await admin.from("players").select("*").eq("id", oldPlayerId).single();
  if (!oldPlayer) throw new Error("Jogador não encontrado.");

  const { data: newPlayer, error: insErr } = await admin
    .from("players")
    .insert({ name: newName, status: "active", group_id: oldPlayer.group_id, seed: oldPlayer.seed })
    .select("*")
    .single();
  if (insErr) throw insErr;

  await admin.from("players").update({ status: "replaced" }).eq("id", oldPlayerId);

  // Substitui o jogador nos jogos ainda não iniciados (grupo e mata-mata)
  await admin
    .from("group_matches")
    .update({ player1_id: newPlayer.id })
    .eq("player1_id", oldPlayerId)
    .eq("status", "scheduled");
  await admin
    .from("group_matches")
    .update({ player2_id: newPlayer.id })
    .eq("player2_id", oldPlayerId)
    .eq("status", "scheduled");
  await admin
    .from("bracket_matches")
    .update({ player1_id: newPlayer.id })
    .eq("player1_id", oldPlayerId)
    .in("status", ["pending", "scheduled"]);
  await admin
    .from("bracket_matches")
    .update({ player2_id: newPlayer.id })
    .eq("player2_id", oldPlayerId)
    .in("status", ["pending", "scheduled"]);

  return newPlayer;
}
