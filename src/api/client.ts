import { env } from "../config/env";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

get isRevisionConflict(): boolean {
    return this.status === 409 && this.code === "conflict";
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

type TokenProvider = () => Promise<string | null>;

let provideToken: TokenProvider = async () => null;

export function setApiTokenProvider(provider: TokenProvider): void {
  provideToken = provider;
}

type UnauthorizedHandler = () => void;

let handleUnauthorized: UnauthorizedHandler = () => undefined;

/**
 * Registrado pelo `AuthProvider` para reagir a uma sessao recusada.
 *
 * O cliente Supabase percebe o proprio token expirar, mas nao percebe o
 * backend recusar a sessao — por revogacao, por queda do nivel de garantia ou
 * por conta excluida em outro dispositivo. Sem isto, a pessoa ficaria numa
 * tela autenticada colecionando erros sem entender que precisa entrar de novo.
 */
export function setApiUnauthorizedHandler(handler: UnauthorizedHandler): void {
  handleUnauthorized = handler;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;

  anonymous?: boolean;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;

  const text = await response.text();
  if (text.length === 0) return undefined;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function toApiError(status: number, payload: unknown): ApiError {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof (payload as { error: unknown }).error === "object" &&
    (payload as { error: unknown }).error !== null
  ) {
    const error = (payload as { error: Record<string, unknown> }).error;
    return new ApiError(
      status,
      typeof error.code === "string" ? error.code : "unknown",
      typeof error.message === "string"
        ? error.message
        : "A operacao nao pode ser concluida.",
      error.details,
    );
  }

  return new ApiError(status, "unknown", "A operacao nao pode ser concluida.");
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  if (!env.remoteEnabled) {
    throw new ApiError(
      0,
      "remote_disabled",
      "O aplicativo esta configurado apenas para o modo convidado.",
    );
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  const isFormData = options.body instanceof FormData;

  if (options.body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  if (!options.anonymous) {
    const token = await provideToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: isFormData
        ? (options.body as FormData)
        : options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
      ...(options.signal ? { signal: options.signal } : {}),
    });
  } catch (error) {

if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      0,
      "network_error",
      "Nao foi possivel falar com o servidor. Verifique a conexao.",
    );
  }

  const payload = await parseBody(response);

  if (!response.ok) {
    // As rotas anonimas respondem 401 para credencial errada, que e uma
    // falha de tentativa e nao uma sessao perdida.
    if (response.status === 401 && !options.anonymous) {
      handleUnauthorized();
    }
    throw toApiError(response.status, payload);
  }

  return payload as T;
}
