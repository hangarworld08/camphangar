"use client";

import { useEffect, useState } from "react";
import { useTournamentData } from "@/hooks/useTournamentData";
import { playerName, PHASE_LABEL } from "@/lib/display";
import { Logo } from "@/components/Logo";
import { formatTime } from "@/components/Clock";
import { BracketMatch, GroupMatch } from "@/lib/types";

async function api(path: string, body?: unknown, method = "POST") {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Erro inesperado.");
  return data;
}

export default function AdmPage() {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    fetch("/api/admin/session")
      .then((r) => r.json())
      .then((d) => setAuthed(!!d.authenticated))
      .finally(() => setChecking(false));
  }, []);

  if (checking) return null;
  if (!authed) return <LoginForm onSuccess={() => setAuthed(true)} />;
  return <Dashboard onLogout={() => setAuthed(false)} />;
}

function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api("/api/admin/login", { password });
      onSuccess();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3 justify-center">
          <Logo size={36} />
          <span className="font-display text-lg font-bold">Painel Organizador</span>
        </div>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Senha do organizador"
          className="bg-bg border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gold"
        />
        {error && <p className="text-live text-xs">{error}</p>}
        <button
          disabled={loading}
          className="bg-gold text-black font-semibold rounded-lg py-2 text-sm hover:brightness-110 transition disabled:opacity-50"
        >
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const { settings, players, groups, groupMatches, bracketMatches } = useTournamentData();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [namesText, setNamesText] = useState("");
  const [startTime, setStartTime] = useState("");

  function flash(text: string) {
    setMsg(text);
    setTimeout(() => setMsg(null), 4000);
  }

  async function run(fn: () => Promise<unknown>, okMsg: string) {
    setBusy(true);
    try {
      await fn();
      flash(okMsg);
    } catch (e) {
      flash("Erro: " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const activePlayers = players.filter((p) => p.status === "active");
  const waitlist = players.filter((p) => p.status === "waitlist");
  const groupsDone =
    groupMatches.length > 0 && groupMatches.every((m) => m.status === "done" || m.status === "wo");

  const allMatches = [
    ...groupMatches.map((m) => ({ ...m, kind: "group" as const, groupName: groups.find((g) => g.id === m.group_id)?.name })),
    ...bracketMatches.map((m) => ({ ...m, kind: "bracket" as const })),
  ].sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));

  const liveMatches = allMatches.filter((m) => m.status === "live");
  const upNext = allMatches.filter((m) => m.status === "scheduled").slice(0, 8);
  const finished = allMatches.filter((m) => m.status === "done" || m.status === "wo");

  return (
    <div className="flex-1 flex flex-col">
      <header className="border-b border-border bg-bg-elevated/60 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={34} />
            <div>
              <h1 className="font-display text-lg font-bold leading-none flex items-center gap-2">
                Painel Organizador
                <span className="text-[10px] bg-gold text-black px-1.5 py-0.5 rounded font-bold">ADMIN</span>
              </h1>
              <p className="text-[11px] text-text-dim uppercase tracking-widest">
                Fase: {PHASE_LABEL[settings?.phase ?? "setup"]}
              </p>
            </div>
          </div>
          <button
            onClick={() =>
              fetch("/api/admin/logout", { method: "POST" }).then(() => onLogout())
            }
            className="text-xs px-3 py-1.5 rounded-full border border-border text-text-dim hover:text-text"
          >
            Sair do painel
          </button>
        </div>
      </header>

      {msg && (
        <div className="max-w-7xl mx-auto w-full px-4 md:px-6 pt-3">
          <div className="card px-4 py-2 text-sm border-gold-dim">{msg}</div>
        </div>
      )}

      <main className="max-w-7xl mx-auto w-full px-4 md:px-6 py-6 grid lg:grid-cols-2 gap-6">
        {/* Cadastro / Sorteio */}
        <section className="card p-5 flex flex-col gap-3">
          <h2 className="font-display gold-text uppercase text-sm tracking-widest">
            Jogadores &amp; sorteio de grupos
          </h2>
          <p className="text-xs text-text-dim">
            1 nome por linha. Os 32 primeiros entram como titulares; os demais vão para a lista de espera.
          </p>
          <textarea
            value={namesText}
            onChange={(e) => setNamesText(e.target.value)}
            rows={6}
            placeholder={"Nome 1\nNome 2\nNome 3\n..."}
            className="bg-bg border border-border rounded-lg px-3 py-2 text-sm font-mono resize-y focus:outline-none focus:border-gold"
          />
          <div className="flex gap-2 flex-wrap">
            <button
              disabled={busy}
              onClick={() =>
                run(
                  () => api("/api/admin/players", { names: namesText.split("\n") }),
                  "Lista de jogadores salva."
                )
              }
              className="bg-bg-elevated border border-border hover:border-gold-dim rounded-lg px-4 py-2 text-sm"
            >
              Salvar lista
            </button>
            <button
              disabled={busy || activePlayers.length !== 32}
              onClick={() => run(() => api("/api/admin/draw-groups"), "Grupos sorteados!")}
              className="bg-gold text-black font-semibold rounded-lg px-4 py-2 text-sm disabled:opacity-40"
            >
              Sortear grupos e gerar tabela
            </button>
          </div>
          <p className="text-xs text-text-dim">
            {activePlayers.length}/32 titulares · {waitlist.length} na lista de espera
          </p>
        </section>

        {/* Início do campeonato */}
        <section className="card p-5 flex flex-col gap-3">
          <h2 className="font-display gold-text uppercase text-sm tracking-widest">Controle do campeonato</h2>
          {!settings?.started ? (
            <>
              <p className="text-xs text-text-dim">
                Ao iniciar, o cronograma reativo começa a contar: cada partida é agendada 3 min após o
                término da anterior na mesma estação.
              </p>
              <div className="flex gap-2 items-center flex-wrap">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="bg-bg border border-border rounded-lg px-3 py-2 text-sm"
                />
                <button
                  disabled={busy || groupMatches.length === 0}
                  onClick={() => {
                    let iso: string | undefined;
                    if (startTime) {
                      const [h, m] = startTime.split(":").map(Number);
                      const d = new Date();
                      d.setHours(h, m, 0, 0);
                      iso = d.toISOString();
                    }
                    run(() => api("/api/admin/start", { start_time: iso }), "Campeonato iniciado!");
                  }}
                  className="bg-gold text-black font-semibold rounded-lg px-4 py-2 text-sm disabled:opacity-40"
                >
                  Iniciar campeonato
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-win">
              Campeonato em andamento desde {formatTime(settings.champ_start_time)}.
            </p>
          )}

          {groupsDone && settings?.phase === "groups" && (
            <button
              disabled={busy}
              onClick={() => run(() => api("/api/admin/generate-bracket"), "Chave do mata-mata gerada!")}
              className="mt-2 bg-gold text-black font-semibold rounded-lg px-4 py-2 text-sm w-fit"
            >
              Gerar chave do mata-mata
            </button>
          )}

          <SubstitutePanel players={players} busy={busy} run={run} />
        </section>

        {/* Ao vivo */}
        <section className="card p-5 flex flex-col gap-3 lg:col-span-2">
          <h2 className="font-display gold-text uppercase text-sm tracking-widest">Partidas ao vivo</h2>
          {liveMatches.length === 0 && <p className="text-sm text-text-dim">Nenhuma partida em andamento.</p>}
          <div className="grid md:grid-cols-2 gap-3">
            {liveMatches.map((m) => (
              <LiveMatchControl key={m.id} match={m} players={players} busy={busy} run={run} />
            ))}
          </div>
        </section>

        {/* Próximas */}
        <section className="card p-5 flex flex-col gap-3">
          <h2 className="font-display gold-text uppercase text-sm tracking-widest">Próximas partidas</h2>
          <div className="flex flex-col divide-y divide-border">
            {upNext.map((m) => (
              <div key={m.id} className="py-2 flex items-center justify-between text-sm gap-2">
                <span className="text-text-dim">
                  PS{m.station ?? "?"} · {formatTime(m.scheduled_at)}
                </span>
                <span className="truncate">
                  {playerName(players, m.player1_id)} <span className="text-text-dim">vs</span>{" "}
                  {playerName(players, m.player2_id)}
                </span>
                <button
                  disabled={busy || !m.player1_id || !m.player2_id}
                  onClick={() =>
                    run(
                      () => api("/api/admin/match", { kind: m.kind, id: m.id, action: "start" }, "PATCH"),
                      "Partida iniciada."
                    )
                  }
                  className="text-xs bg-bg-elevated border border-border rounded-full px-3 py-1 hover:border-gold-dim disabled:opacity-40 shrink-0"
                >
                  Iniciar
                </button>
              </div>
            ))}
            {upNext.length === 0 && <p className="text-sm text-text-dim">Sem jogos agendados.</p>}
          </div>
        </section>

        {/* Correção manual */}
        <section className="card p-5 flex flex-col gap-3">
          <h2 className="font-display gold-text uppercase text-sm tracking-widest">Correção manual</h2>
          <div className="flex flex-col divide-y divide-border max-h-96 overflow-y-auto">
            {finished.map((m) => (
              <CorrectionRow key={m.id} match={m} players={players} busy={busy} run={run} />
            ))}
            {finished.length === 0 && <p className="text-sm text-text-dim">Nenhuma partida concluída ainda.</p>}
          </div>
        </section>
      </main>
    </div>
  );
}

type AnyMatch = (GroupMatch & { kind: "group"; groupName?: string }) | (BracketMatch & { kind: "bracket" });

function LiveMatchControl({
  match,
  players,
  busy,
  run,
}: {
  match: AnyMatch;
  players: ReturnType<typeof useTournamentData>["players"];
  busy: boolean;
  run: (fn: () => Promise<unknown>, okMsg: string) => Promise<void>;
}) {
  const [s1, setS1] = useState(match.score1 ?? 0);
  const [s2, setS2] = useState(match.score2 ?? 0);

  return (
    <div className="rounded-xl border border-live/40 bg-live/5 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between text-xs text-text-dim">
        <span>PS{match.station ?? "?"}</span>
        <span className="text-live font-semibold uppercase tracking-wider flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-live animate-pulse-live" /> Ao vivo
        </span>
      </div>

      {[1, 2].map((side) => {
        const pid = side === 1 ? match.player1_id : match.player2_id;
        const score = side === 1 ? s1 : s2;
        return (
          <div key={side} className="flex items-center justify-between gap-2">
            <span className="font-display truncate">{playerName(players, pid)}</span>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl font-bold w-6 text-center">{score}</span>
              <button
                disabled={busy}
                onClick={() => {
                  side === 1 ? setS1((v) => v + 1) : setS2((v) => v + 1);
                  run(
                    () => api("/api/admin/match", { kind: match.kind, id: match.id, action: "goal", side }, "PATCH"),
                    "Gol registrado!"
                  );
                }}
                className="text-xs bg-gold text-black font-semibold rounded-full h-7 w-7 hover:brightness-110"
              >
                +1
              </button>
            </div>
          </div>
        );
      })}

      <div className="flex gap-2 pt-1">
        <button
          disabled={busy}
          onClick={() =>
            run(
              () =>
                api(
                  "/api/admin/match",
                  { kind: match.kind, id: match.id, action: "confirm", score1: s1, score2: s2 },
                  "PATCH"
                ),
              "Resultado confirmado."
            )
          }
          className="flex-1 bg-win/20 text-win border border-win/40 rounded-lg py-1.5 text-xs font-semibold"
        >
          Encerrar e confirmar
        </button>
        <WoButton match={match} busy={busy} run={run} />
      </div>
    </div>
  );
}

function WoButton({
  match,
  busy,
  run,
}: {
  match: AnyMatch;
  busy: boolean;
  run: (fn: () => Promise<unknown>, okMsg: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs bg-bg-elevated border border-border rounded-lg px-3 py-1.5"
      >
        W.O.
      </button>
    );
  }
  return (
    <div className="flex gap-1">
      {[match.player1_id, match.player2_id].map(
        (pid, i) =>
          pid && (
            <button
              key={pid}
              disabled={busy}
              onClick={() =>
                run(
                  () =>
                    api(
                      "/api/admin/match",
                      { kind: match.kind, id: match.id, action: "wo", wo_winner_id: pid },
                      "PATCH"
                    ),
                  "W.O. aplicado."
                ).then(() => setOpen(false))
              }
              className="text-[11px] bg-bg-elevated border border-border rounded-lg px-2 py-1.5"
            >
              Vence J{i + 1}
            </button>
          )
      )}
    </div>
  );
}

function CorrectionRow({
  match,
  players,
  busy,
  run,
}: {
  match: AnyMatch;
  players: ReturnType<typeof useTournamentData>["players"];
  busy: boolean;
  run: (fn: () => Promise<unknown>, okMsg: string) => Promise<void>;
}) {
  const [s1, setS1] = useState(match.score1 ?? 0);
  const [s2, setS2] = useState(match.score2 ?? 0);

  return (
    <div className="py-2 flex items-center gap-2 text-sm">
      <span className="truncate flex-1">
        {playerName(players, match.player1_id)} <span className="text-text-dim">vs</span>{" "}
        {playerName(players, match.player2_id)}
      </span>
      <input
        type="number"
        value={s1}
        onChange={(e) => setS1(Number(e.target.value))}
        className="w-12 bg-bg border border-border rounded px-1 py-0.5 text-center"
      />
      <span className="text-text-dim">x</span>
      <input
        type="number"
        value={s2}
        onChange={(e) => setS2(Number(e.target.value))}
        className="w-12 bg-bg border border-border rounded px-1 py-0.5 text-center"
      />
      <button
        disabled={busy}
        onClick={() =>
          run(
            () =>
              api(
                "/api/admin/match",
                { kind: match.kind, id: match.id, action: "edit", score1: s1, score2: s2 },
                "PATCH"
              ),
            "Placar corrigido."
          )
        }
        className="text-xs bg-bg-elevated border border-border rounded-lg px-2 py-1 hover:border-gold-dim"
      >
        Salvar
      </button>
    </div>
  );
}

function SubstitutePanel({
  players,
  busy,
  run,
}: {
  players: ReturnType<typeof useTournamentData>["players"];
  busy: boolean;
  run: (fn: () => Promise<unknown>, okMsg: string) => Promise<void>;
}) {
  const [oldId, setOldId] = useState("");
  const [newName, setNewName] = useState("");
  const eligible = players.filter((p) => p.status === "active");

  return (
    <div className="border-t border-border pt-3 mt-1 flex flex-col gap-2">
      <h3 className="font-display text-xs uppercase tracking-widest text-text-dim">
        Substituir jogador (lista de espera)
      </h3>
      <select
        value={oldId}
        onChange={(e) => setOldId(e.target.value)}
        className="bg-bg border border-border rounded-lg px-3 py-2 text-sm"
      >
        <option value="">— Selecionar jogador ausente —</option>
        {eligible.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <input
        value={newName}
        onChange={(e) => setNewName(e.target.value)}
        placeholder="Nome do substituto"
        className="bg-bg border border-border rounded-lg px-3 py-2 text-sm"
      />
      <button
        disabled={busy || !oldId || !newName.trim()}
        onClick={() =>
          run(
            () => api("/api/admin/substitute", { old_player_id: oldId, new_name: newName }),
            "Substituição realizada."
          ).then(() => setNewName(""))
        }
        className="bg-gold text-black font-semibold rounded-lg px-4 py-2 text-sm disabled:opacity-40 w-fit"
      >
        Confirmar substituição
      </button>
    </div>
  );
}
