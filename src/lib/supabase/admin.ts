import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Client privilegiado (Service Role Key). Só pode ser importado dentro de
 * Route Handlers (`src/app/api/**`) ou Server Actions — nunca em componentes
 * client ("use client"). O import "server-only" garante isso em build time.
 */
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
