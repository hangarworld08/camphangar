import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recomputeSchedule } from "@/lib/tournament";

export async function POST(req: NextRequest) {
  const { start_time } = (await req.json().catch(() => ({}))) as { start_time?: string };
  const admin = createAdminClient();

  const champStart = start_time ? new Date(start_time).toISOString() : new Date().toISOString();

  const { error } = await admin
    .from("settings")
    .update({ started: true, champ_start_time: champStart })
    .eq("id", 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await recomputeSchedule(admin);
  return NextResponse.json({ ok: true, champ_start_time: champStart });
}
