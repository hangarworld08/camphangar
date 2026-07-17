"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  BracketMatch,
  GoalEvent,
  Group,
  GroupMatch,
  Player,
  Settings,
} from "@/lib/types";

export function useTournamentData() {
  const supabase = useMemo(() => createClient(), []);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupMatches, setGroupMatches] = useState<GroupMatch[]>([]);
  const [bracketMatches, setBracketMatches] = useState<BracketMatch[]>([]);
  const [goalEvents, setGoalEvents] = useState<GoalEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadAll() {
      const [s, p, g, gm, bm, ge] = await Promise.all([
        supabase.from("settings").select("*").eq("id", 1).single(),
        supabase.from("players").select("*").order("seed", { ascending: true }),
        supabase.from("groups").select("*").order("name", { ascending: true }),
        supabase.from("group_matches").select("*"),
        supabase.from("bracket_matches").select("*"),
        supabase.from("goal_events").select("*").order("created_at", { ascending: false }).limit(20),
      ]);
      if (!mounted) return;
      if (s.data) setSettings(s.data as Settings);
      if (p.data) setPlayers(p.data as Player[]);
      if (g.data) setGroups(g.data as Group[]);
      if (gm.data) setGroupMatches(gm.data as GroupMatch[]);
      if (bm.data) setBracketMatches(bm.data as BracketMatch[]);
      if (ge.data) setGoalEvents(ge.data as GoalEvent[]);
      setLoading(false);
    }

    loadAll();

    const channel = supabase
      .channel("tournament-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "settings" }, (payload) => {
        setSettings(payload.new as Settings);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, () => loadAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "groups" }, () => loadAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "group_matches" }, () => loadAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "bracket_matches" }, () => loadAll())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "goal_events" }, (payload) => {
        setGoalEvents((prev) => [payload.new as GoalEvent, ...prev].slice(0, 20));
      })
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { settings, players, groups, groupMatches, bracketMatches, goalEvents, loading };
}
