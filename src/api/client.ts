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

  /** Conflito de revisao ao gravar um snapshot. */
  get isRevisionConflict(): boolean {
    return this.status === 409 && this.code === "conflict";
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

type TokenProvider = () => Promise<string | null>;

let provideToken: TokenProvider = async () => null;

/**
 * Registrado pelo `AuthProvider`.
 *
 * A camada de API pede o token por callback em vez de importar o contexto de
 * autenticacao, o que criaria um ciclo entre os dois modulos e obrigaria cada
 * chamada a receber o token como parametro.
 */
export function setApiTokenProvider(provider: TokenProvider): void {
  provideToken = provider;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Requisicoes de autenticacao acontecem antes de existir sessao. */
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
    // Rede indisponivel: distinguir da falha de servidor permite ao chamador
    // decidir entre repetir depois e mostrar erro definitivo.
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
    throw toApiError(response.status, payload);
  }

  return payload as T;
}
