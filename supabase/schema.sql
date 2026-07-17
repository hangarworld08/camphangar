-- =========================================================
-- Hangar World · Campeonato FC26 — Schema Supabase (Postgres)
-- Rode este arquivo inteiro no SQL Editor do seu projeto Supabase.
-- =========================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------
-- ENUM helpers (usamos text + check para simplicidade de migração)
-- ---------------------------------------------------------

-- ---------------------------------------------------------
-- settings: linha única com o estado geral do campeonato
-- ---------------------------------------------------------
create table if not exists settings (
  id int primary key default 1,
  phase text not null default 'setup', -- setup | groups | r16 | qf | sf | third | final | done
  started boolean not null default false,
  champ_start_time timestamptz,
  tv_mode boolean not null default false,
  constraint settings_singleton check (id = 1)
);
insert into settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------
-- players: participantes ativos, fila de espera e eliminados
-- ---------------------------------------------------------
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'active', -- active | waitlist | replaced | eliminated
  group_id uuid,
  seed int, -- ordem de entrada, usado no sorteio
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- groups: A..H
-- ---------------------------------------------------------
create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique -- 'A', 'B', ...
);

alter table players
  add constraint players_group_fk foreign key (group_id) references groups(id) on delete set null;

-- ---------------------------------------------------------
-- group_matches: 2 jogos por jogador dentro do grupo
-- ---------------------------------------------------------
create table if not exists group_matches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  player1_id uuid references players(id),
  player2_id uuid references players(id),
  score1 int,
  score2 int,
  status text not null default 'scheduled', -- scheduled | live | done | wo
  wo_winner_id uuid references players(id),
  station int, -- 1 ou 2
  order_in_station int,
  duration_minutes int not null default 8, -- 5 min jogo + 3 min setup
  scheduled_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- bracket_matches: mata-mata (r16, qf, sf, third, final)
-- ---------------------------------------------------------
create table if not exists bracket_matches (
  id uuid primary key default gen_random_uuid(),
  phase text not null, -- r16 | qf | sf | third | final
  slot int not null, -- posição do confronto dentro da fase (1-based)
  player1_id uuid references players(id),
  player2_id uuid references players(id),
  score1 int,
  score2 int,
  status text not null default 'pending', -- pending | scheduled | live | done | wo
  wo_winner_id uuid references players(id),
  station int,
  order_in_station int,
  duration_minutes int not null default 9, -- ajustado por fase ao gerar
  scheduled_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  feeds_match_id uuid references bracket_matches(id),
  feeds_slot int, -- 1 ou 2: em qual lado do próximo confronto o vencedor entra
  loser_feeds_match_id uuid references bracket_matches(id), -- usado nas semis -> disputa de 3º
  loser_feeds_slot int,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- goal_events: histórico de gols, usado para disparar a animação
-- ---------------------------------------------------------
create table if not exists goal_events (
  id uuid primary key default gen_random_uuid(),
  match_type text not null, -- 'group' | 'bracket'
  match_id uuid not null,
  player_id uuid references players(id),
  player_name text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- RLS: leitura pública, escrita somente via service role (API do admin)
-- ---------------------------------------------------------
alter table settings enable row level security;
alter table players enable row level security;
alter table groups enable row level security;
alter table group_matches enable row level security;
alter table bracket_matches enable row level security;
alter table goal_events enable row level security;

create policy "public read settings" on settings for select using (true);
create policy "public read players" on players for select using (true);
create policy "public read groups" on groups for select using (true);
create policy "public read group_matches" on group_matches for select using (true);
create policy "public read bracket_matches" on bracket_matches for select using (true);
create policy "public read goal_events" on goal_events for select using (true);

-- Nenhuma policy de INSERT/UPDATE/DELETE é criada para o role "anon".
-- Isso significa: só o Service Role Key (usado nas rotas /api/admin/* do
-- servidor, nunca exposto ao navegador) pode escrever nessas tabelas.

-- ---------------------------------------------------------
-- Realtime: habilita os canais para o site público acompanhar ao vivo
-- ---------------------------------------------------------
alter publication supabase_realtime add table settings;
alter publication supabase_realtime add table players;
alter publication supabase_realtime add table groups;
alter publication supabase_realtime add table group_matches;
alter publication supabase_realtime add table bracket_matches;
alter publication supabase_realtime add table goal_events;
