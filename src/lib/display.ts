import { BracketPhase, Phase, Player } from "@/lib/types";

export const PHASE_LABEL: Record<Phase, string> = {
  setup: "Aguardando sorteio",
  groups: "Fase de grupos",
  r16: "Oitavas de final",
  qf: "Quartas de final",
  sf: "Semifinal",
  third: "Disputa de 3º lugar",
  final: "Final",
  done: "Campeonato encerrado",
};

export const BRACKET_PHASE_LABEL: Record<BracketPhase, string> = {
  r16: "Oitavas de Final",
  qf: "Quartas de Final",
  sf: "Semifinal",
  third: "Disputa de 3º Lugar",
  final: "Final",
};

export function playerName(players: Player[], id: string | null | undefined) {
  if (!id) return "A definir";
  return players.find((p) => p.id === id)?.name ?? "?";
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}
