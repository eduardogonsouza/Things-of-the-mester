/**
 * Configuracao lida de `import.meta.env`.
 *
 * A ausencia de configuracao nao e um erro: o aplicativo nasceu local-first e
 * precisa continuar abrindo sem backend nenhum. Quando falta qualquer uma das
 * variaveis, `remoteEnabled` fica falso e a interface oferece somente o modo
 * convidado, sem tentar nenhuma chamada de rede.
 */

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const apiBaseUrl = readString(import.meta.env.VITE_API_BASE_URL).replace(
  /\/+$/,
  "",
);
const supabaseUrl = readString(import.meta.env.VITE_SUPABASE_URL).replace(
  /\/+$/,
  "",
);
const supabaseAnonKey = readString(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const env = {
  apiBaseUrl,
  supabaseUrl,
  supabaseAnonKey,
  remoteEnabled:
    apiBaseUrl.length > 0 &&
    supabaseUrl.length > 0 &&
    supabaseAnonKey.length > 0,
} as const;
