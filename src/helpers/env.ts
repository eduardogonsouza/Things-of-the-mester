function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isLoopback(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1"
  );
}

function validateUrl(
  raw: string,
  label: string,
  allowRelative: boolean,
): { error: string | null; value: string } {
  if (!raw) return { value: "", error: null };

  if (allowRelative && raw.startsWith("/") && !raw.startsWith("//")) {
    if (raw.includes("\\") || raw.includes("#") || raw.includes("?")) {
      return {
        value: "",
        error: `${label} deve ser uma origem ou um caminho sem query/hash.`,
      };
    }
    return { value: raw.replace(/\/+$/, ""), error: null };
  }

  try {
    const parsed = new URL(raw);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      throw new Error("invalid URL");
    }
    if (parsed.protocol !== "https:" && !isLoopback(parsed.hostname)) {
      return {
        value: "",
        error: `${label} precisa usar HTTPS fora do ambiente local.`,
      };
    }
    return { value: raw.replace(/\/+$/, ""), error: null };
  } catch {
    return { value: "", error: `${label} não contém uma URL válida.` };
  }
}

export interface EnvironmentInput {
  VITE_API_BASE_URL?: unknown;
  VITE_SUPABASE_ANON_KEY?: unknown;
  VITE_SUPABASE_URL?: unknown;
}

export function resolveEnvironment(input: EnvironmentInput) {
  const api = validateUrl(
    readString(input.VITE_API_BASE_URL),
    "VITE_API_BASE_URL",
    true,
  );
  const supabase = validateUrl(
    readString(input.VITE_SUPABASE_URL),
    "VITE_SUPABASE_URL",
    false,
  );
  const supabaseAnonKey = readString(input.VITE_SUPABASE_ANON_KEY);

  const configuredCount = [
    api.value,
    supabase.value,
    supabaseAnonKey,
  ].filter(Boolean).length;
  const configurationError =
    api.error ??
    supabase.error ??
    (configuredCount > 0 && configuredCount < 3
      ? "A configuração remota está incompleta. Defina as três variáveis VITE_API_BASE_URL, VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY."
      : null);

  return {
    apiBaseUrl: api.value,
    supabaseUrl: supabase.value,
    supabaseAnonKey,
    remoteEnabled: configuredCount === 3 && configurationError === null,
    remoteConfigurationError: configurationError,
  } as const;
}

export const env = resolveEnvironment({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
});
