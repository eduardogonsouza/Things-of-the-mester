import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env";

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!env.remoteEnabled) {
    return null;
  }

  client ??= createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,

      detectSessionInUrl: true,
      storageKey: "mester-tabletop-auth",
    },
  });

  return client;
}

export function readAssuranceLevel(accessToken: string): string | null {
  const payload = accessToken.split(".")[1];
  if (!payload) return null;

  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const decoded: unknown = JSON.parse(json);

    if (typeof decoded !== "object" || decoded === null) return null;
    const { aal } = decoded as { aal?: unknown };
    return typeof aal === "string" ? aal : null;
  } catch {
    return null;
  }
}
