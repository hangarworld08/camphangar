"use client";

import { useEffect, useRef, useState } from "react";
import { GoalEvent } from "@/lib/types";

export function GoalAnimation({ events }: { events: GoalEvent[] }) {
  const seen = useRef<Set<string> | null>(null);
  const [queue, setQueue] = useState<GoalEvent[]>([]);
  const [current, setCurrent] = useState<GoalEvent | null>(null);

  // Na primeira carga, marca tudo que já existe como "visto" para não
  // reexibir gols antigos ao abrir a página.
  useEffect(() => {
    if (seen.current === null) {
      seen.current = new Set(events.map((e) => e.id));
      return;
    }
    const fresh = events.filter((e) => !seen.current!.has(e.id));
    if (fresh.length > 0) {
      fresh.forEach((e) => seen.current!.add(e.id));
      setQueue((q) => [...q, ...fresh.reverse()]);
    }
  }, [events]);

  useEffect(() => {
    if (!current && queue.length > 0) {
      const [next, ...rest] = queue;
      setCurrent(next);
      setQueue(rest);
      const t = setTimeout(() => setCurrent(null), 3200);
      return () => clearTimeout(t);
    }
  }, [queue, current]);

  if (!current) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      <div className="animate-goal flex flex-col items-center gap-2 rounded-2xl bg-black/70 px-10 py-8 backdrop-blur-md border border-gold/40">
        <span className="font-display text-6xl md:text-8xl font-bold tracking-wide gold-text drop-shadow-[0_0_25px_rgba(232,185,35,0.6)]">
          GOOOOL!
        </span>
        <span className="font-display text-2xl md:text-4xl text-text">{current.player_name}</span>
      </div>
    </div>
  );
}
