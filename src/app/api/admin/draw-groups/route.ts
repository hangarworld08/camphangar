import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { drawGroupsAndMatches } from "@/lib/tournament";

export async function POST() {
  const admin = createAdminClient();
  try {
    await drawGroupsAndMatches(admin);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
