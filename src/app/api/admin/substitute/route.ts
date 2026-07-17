import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { substitutePlayer } from "@/lib/tournament";

export async function POST(req: NextRequest) {
  const { old_player_id, new_name } = (await req.json()) as { old_player_id: string; new_name: string };
  if (!old_player_id || !new_name?.trim()) {
    return NextResponse.json({ error: "Informe o jogador a substituir e o nome do novo jogador." }, { status: 400 });
  }
  const admin = createAdminClient();
  try {
    const newPlayer = await substitutePlayer(admin, old_player_id, new_name.trim());
    return NextResponse.json({ player: newPlayer });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
