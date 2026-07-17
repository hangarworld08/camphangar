"use client";

import { useMemo, useState } from "react";
import { useTournamentData } from "@/hooks/useTournamentData";
import { computeStandings } from "@/lib/standings";
import { PHASE_LABEL, playerName } from "@/lib/display";
import { Logo } from "@/components/Logo";
import { Clock } from "@/components/Clock";
import { StandingsTable } from "@/components/StandingsTable";
import { MatchCard } from "@/components/MatchCard";
import { BracketView } from "@/components/BracketView";
import { QrPanel } from "@/components/QrPanel";
import { GoalAnimation } from "@/components/GoalAnimation";
import { ChampionReveal } from "@/components/ChampionReveal";

type Tab = "grupos" | "vivo" | "todos" | "matamata";

export default function PublicHome() {
  const { settings, players, groups, groupMatches, bracketMatches, goalEvents, loading } = useTournamentData();
  const [tab, setTab] = useState<Tab>("vivo");
  const [tvMode, setTvMode] = useState(false);

  const liveGroup = groupMatches.filter((m) => m.status === "live");
  const liveBracket = bracketMatches.filter((m) => m.status === "live");
  const liveAll = [...liveGroup, ...liveBracket];

  const standingsByGroup = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeStandings>>();
    for (const g of groups) {
      const matches = groupMatches.filter((m) => m.group_id === g.id);
      map.set(g.id, computeStandings(matches, players));
    }
    return map;
  }, [groups, groupMatches, players]);

  const finalMatch = bracketMatches.find((m) => m.phase === "final");
  const thirdMatch = bracketMatches.find((m) => m.phase === "third");

  if (loading) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <p className="text-text-dim font-display tracking-widest uppercase">Carregando campeonato…</p>
      </main>
    );
  }

  return (
    <div className={`flex-1 flex flex-col ${tvMode ? "tv-mode" : ""}`}>
      <GoalAnimation events={goalEvents} />
      <ChampionReveal
        phase={settings?.phase ?? "setup"}
        finalMatch={finalMatch}
        thirdMatch={thirdMatch}
        players={players}
      />

      {/* Header */}
      <header className="border-b border-border bg-bg-elevated/60 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo size={38} />
            <div>
              <h1 className="font-display text-lg md:text-xl font-bold leading-none">Campeonato FC26</h1>
              <p className="text-[11px] text-text-dim uppercase tracking-widest">Hangar World · Edição Presencial</p>
            </div>
          </div>
          <div className="flex items-center gap-4 md:gap-6">
            <div className="text-right hidden sm:block">
              <p className="text-[11px] text-text-dim uppercase tracking-widest">Fase atual</p>
              <p className="font-display font-semibold gold-text text-sm md:text-base">
                {PHASE_LABEL[settings?.phase ?? "setup"]}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-text-dim uppercase tracking-widest">Horário</p>
              <p className="font-display font-semibold text-sm md:text-base">
                <Clock />
              </p>
            </div>
            <button
              onClick={() => setTvMode((v) => !v)}
              className="text-xs px-3 py-1.5 rounded-full border border-gold-dim text-gold-soft hover:bg-gold/10 transition"
            >
              {tvMode ? "Sair do modo TV" : "Modo TV"}
            </button>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <nav className="max-w-7xl mx-auto w-full px-4 md:px-6 pt-4 flex gap-2 overflow-x-auto">
        {(
          [
            ["vivo", "Ao Vivo"],
            ["grupos", "Grupos"],
            ["todos", "Todos os Jogos"],
            ["matamata", "Mata-Mata"],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition border ${
              tab === key
                ? "bg-gold text-black border-gold"
                : "border-border text-text-dim hover:border-gold-dim hover:text-text"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="max-w-7xl mx-auto w-full px-4 md:px-6 py-6 flex-1 flex flex-col gap-8">
        {tab === "vivo" && (
          <section className="flex flex-col gap-6">
            <h2 className="font-display text-sm uppercase tracking-widest text-text-dim">
              Estações PS5 ativas em campo
            </h2>
            {liveAll.length === 0 ? (
              <div className="card p-10 text-center text-text-dim">
                Nenhuma partida em andamento no momento. Volte já já!
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {liveAll.map((m) => (
                  <MatchCard
                    key={m.id}
                    label={"group_id" in m ? "Fase de Grupos" : "Mata-Mata"}
                    player1={playerName(players, m.player1_id)}
                    player2={playerName(players, m.player2_id)}
                    score1={m.score1}
                    score2={m.score2}
                    status={m.status}
                    station={m.station}
                    scheduledAt={m.scheduled_at}
                  />
                ))}
              </div>
            )}
            <div className="max-w-md">
              <QrPanel />
            </div>
          </section>
        )}

        {tab === "grupos" && (
          <section className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {groups.map((g) => (
              <StandingsTable key={g.id} groupName={g.name} standings={standingsByGroup.get(g.id) ?? []} />
            ))}
            {groups.length === 0 && (
              <div className="card p-10 text-center text-text-dim col-span-full">
                Os grupos ainda não foram sorteados.
              </div>
            )}
          </section>
        )}

        {tab === "todos" && (
          <section className="flex flex-col gap-8">
            {groups.map((g) => {
              const matches = groupMatches
                .filter((m) => m.group_id === g.id)
                .sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
              if (matches.length === 0) return null;
              return (
                <div key={g.id} className="flex flex-col gap-3">
                  <h3 className="font-display text-lg gold-text">Grupo {g.name}</h3>
                  <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {matches.map((m) => (
                      <MatchCard
                        key={m.id}
                        label={`PS${m.station ?? "?"}`}
                        player1={playerName(players, m.player1_id)}
                        player2={playerName(players, m.player2_id)}
                        score1={m.score1}
                        score2={m.score2}
                        status={m.status}
                        station={m.station}
                        scheduledAt={m.scheduled_at}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
            {groupMatches.length === 0 && (
              <div className="card p-10 text-center text-text-dim">Nenhum jogo cadastrado ainda.</div>
            )}
          </section>
        )}

        {tab === "matamata" && <BracketView matches={bracketMatches} players={players} />}
      </main>

      <footer className="border-t border-border mt-auto">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-text-dim">
          <p>© {new Date().getFullYear()} Victor Nascimento e HangarWorld – Todos os direitos reservados.</p>
          <p>
            <span className="gold-text font-medium">Hangar World:</span> estações de PS5 a partir de{" "}
            <span className="text-text font-medium">R$ 15,00/hora</span> — venha jogar!
          </p>
        </div>
      </footer>
    </div>
  );
}
