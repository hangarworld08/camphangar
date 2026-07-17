import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateBracket } from "@/lib/tournament";

export async function POST() {
  const admin = createAdminClient();
  try {
    await generateBracket(admin);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
