import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env";
import { readAssuranceLevel } from "./security";

export { readAssuranceLevel } from "./security";

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!env.remoteEnabled) {
    return null;
  }

  client ??= createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce",
      storageKey: "mester-tabletop-auth",
    },
  });

  return client;
}

export function requireSupabaseClient(): SupabaseClient {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("O acesso remoto está desativado.");
  }
  return supabase;
}
