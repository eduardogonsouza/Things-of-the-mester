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
