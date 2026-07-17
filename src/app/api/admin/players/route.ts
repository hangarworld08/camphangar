import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  const { names } = (await req.json()) as { names: string[] };
  const clean = (names ?? []).map((n) => n.trim()).filter(Boolean);
  if (clean.length === 0) {
    return NextResponse.json({ error: "Nenhum nome enviado." }, { status: 400 });
  }

  const admin = createAdminClient();

  // Remove a lista atual (jogadores que ainda não jogaram nada) e recria.
  await admin.from("players").delete().neq("id", "00000000-0000-0000-0000-000000000000");

  const rows = clean.map((name, i) => ({
    name,
    status: i < 32 ? "active" : "waitlist",
    seed: i,
  }));

  const { data, error } = await admin.from("players").insert(rows).select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ players: data });
}

export async function GET() {
  const admin = createAdminClient();
  const { data, error } = await admin.from("players").select("*").order("seed", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ players: data });
}
