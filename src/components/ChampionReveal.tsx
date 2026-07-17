"use client";

import { useEffect, useMemo, useState } from "react";
import { BracketMatch, Player } from "@/lib/types";

const CONFETTI_COLORS = ["#e8b923", "#f3d27a", "#ffffff", "#34d399", "#e5484d"];

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        duration: 3 + Math.random() * 2.5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 6 + Math.random() * 8,
      })),
    []
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((piece, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${piece.left}%`,
            width: piece.size,
            height: piece.size * 1.6,
            background: piece.color,
            animationDelay: `${piece.delay}s`,
            animationDuration: `${piece.duration}s`,
            borderRadius: 2,
          }}
        />
      ))}
    </div>
  );
}

function name(players: Player[], id: string | null) {
  return players.find((p) => p.id === id)?.name ?? "?";
}

export function ChampionReveal({
  phase,
  finalMatch,
  thirdMatch,
  players,
}: {
  phase: string;
  finalMatch: BracketMatch | undefined;
  thirdMatch: BracketMatch | undefined;
  players: Player[];
}) {
  const [dismissed, setDismissed] = useState(false);
  const [stage, setStage] = useState<"winner" | "podium">("winner");

  useEffect(() => {
    if (phase === "done") {
      setDismissed(false);
      setStage("winner");
      const t = setTimeout(() => setStage("podium"), 4200);
      return () => clearTimeout(t);
    }
  }, [phase]);

  if (phase !== "done" || dismissed || !finalMatch) return null;

  const champion =
    finalMatch.status === "wo"
      ? finalMatch.wo_winner_id
      : (finalMatch.score1 ?? 0) > (finalMatch.score2 ?? 0)
      ? finalMatch.player1_id
      : finalMatch.player2_id;
  const runnerUp = champion === finalMatch.player1_id ? finalMatch.player2_id : finalMatch.player1_id;

  const third =
    thirdMatch?.status === "wo"
      ? thirdMatch.wo_winner_id
      : thirdMatch && (thirdMatch.score1 ?? 0) > (thirdMatch.score2 ?? 0)
      ? thirdMatch.player1_id
      : thirdMatch?.player2_id;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90">
      <Confetti />
      {stage === "winner" ? (
        <div className="animate-reveal flex flex-col items-center gap-4 text-center px-6">
          <span className="font-display text-xl md:text-2xl tracking-[0.3em] text-text-dim uppercase">
            Campeão do Campeonato FC26
          </span>
          <span className="font-display text-7xl md:text-[9rem] font-bold leading-none shimmer drop-shadow-[0_0_60px_rgba(232,185,35,0.7)]">
            {name(players, champion ?? null)}
          </span>
          <span className="text-lg text-text-dim">🏆 Hangar World</span>
        </div>
      ) : (
        <button
          onClick={() => setDismissed(true)}
          className="animate-reveal flex flex-col items-center gap-8 px-6"
          title="Fechar"
        >
          <span className="font-display text-2xl tracking-[0.3em] text-text-dim uppercase">Pódio</span>
          <div className="flex items-end gap-4 md:gap-8">
            <PodiumStep place={2} label={name(players, runnerUp ?? null)} height={130} color="#c7c7cf" />
            <PodiumStep place={1} label={name(players, champion ?? null)} height={180} color="#e8b923" big />
            <PodiumStep place={3} label={name(players, third ?? null)} height={100} color="#b5793a" />
          </div>
          <span className="text-sm text-text-dim">toque para fechar</span>
        </button>
      )}
    </div>
  );
}

function PodiumStep({
  place,
  label,
  height,
  color,
  big,
}: {
  place: number;
  label: string;
  height: number;
  color: string;
  big?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className={`font-display font-semibold ${big ? "text-2xl md:text-3xl" : "text-lg md:text-xl"}`} style={{ color }}>
        {label}
      </span>
      <div
        className="w-24 md:w-32 rounded-t-lg flex items-start justify-center pt-3 font-display font-bold text-3xl"
        style={{ height, background: `linear-gradient(180deg, ${color}, ${color}33)`, color: "#0a0a0a" }}
      >
        {place}º
      </div>
    </div>
  );
}
