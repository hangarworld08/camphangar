export type Phase =
  | "setup"
  | "groups"
  | "r16"
  | "qf"
  | "sf"
  | "third"
  | "final"
  | "done";

export type MatchStatus = "pending" | "scheduled" | "live" | "done" | "wo";

export interface Settings {
  id: number;
  phase: Phase;
  started: boolean;
  champ_start_time: string | null;
  tv_mode: boolean;
}

export interface Player {
  id: string;
  name: string;
  status: "active" | "waitlist" | "replaced" | "eliminated";
  group_id: string | null;
  seed: number | null;
  created_at: string;
}

export interface Group {
  id: string;
  name: string;
}

export interface GroupMatch {
  id: string;
  group_id: string;
  player1_id: string | null;
  player2_id: string | null;
  score1: number | null;
  score2: number | null;
  status: MatchStatus;
  wo_winner_id: string | null;
  station: number | null;
  order_in_station: number | null;
  duration_minutes: number;
  scheduled_at: string | null;
  started_at: string | null;
  ended_at: string | null;
}

export type BracketPhase = "r16" | "qf" | "sf" | "third" | "final";

export interface BracketMatch {
  id: string;
  phase: BracketPhase;
  slot: number;
  player1_id: string | null;
  player2_id: string | null;
  score1: number | null;
  score2: number | null;
  status: MatchStatus;
  wo_winner_id: string | null;
  station: number | null;
  order_in_station: number | null;
  duration_minutes: number;
  scheduled_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  feeds_match_id: string | null;
  feeds_slot: number | null;
  loser_feeds_match_id: string | null;
  loser_feeds_slot: number | null;
}

export interface GoalEvent {
  id: string;
  match_type: "group" | "bracket";
  match_id: string;
  player_id: string | null;
  player_name: string;
  created_at: string;
}

export interface StandingRow {
  player_id: string;
  name: string;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  goal_diff: number;
  played: number;
}

// Duração de cada fase em minutos de jogo (o setup de 3 min é somado à parte)
export const PHASE_GAME_MINUTES: Record<"group" | BracketPhase, number> = {
  group: 5,
  r16: 6,
  qf: 6,
  sf: 7,
  third: 7,
  final: 8,
};

export const SETUP_MINUTES = 3;

export function slotDuration(phase: "group" | BracketPhase): number {
  return PHASE_GAME_MINUTES[phase] + SETUP_MINUTES;
}
