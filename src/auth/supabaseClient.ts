import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env";

let client: SupabaseClient | null = null;

/**
 * Cliente Supabase usado apenas para gerenciar a sessao.
 *
 * Nenhuma leitura ou escrita de dados passa por aqui: campanhas, mesas,
 * biblioteca e imagens vao pela API. O cliente existe porque ele ja resolve
 * persistencia e renovacao do token, que sao a parte chata de manter a mao.
 *
 * Devolve `null` quando o aplicativo esta configurado apenas para o modo
 * convidado.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!env.remoteEnabled) {
    return null;
  }

  client ??= createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Nao ha fluxo de redirecionamento: o token chega pelo corpo da resposta
      // de /auth/verify-totp, nunca pela URL.
      detectSessionInUrl: false,
      storageKey: "mester-tabletop-auth",
    },
  });

  return client;
}

/**
 * Le o nivel de garantia declarado no JWT.
 *
 * A assinatura nao e conferida aqui: quem valida e o backend, a cada
 * requisicao. No cliente isso serve so para decidir qual tela mostrar.
 */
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
