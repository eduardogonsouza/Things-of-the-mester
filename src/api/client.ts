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

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500;
  }
}

interface TokenRequest {
  forceRefresh?: boolean;
}

type TokenProvider = (request?: TokenRequest) => Promise<string | null>;

let provideToken: TokenProvider = async () => null;

export function setApiTokenProvider(provider: TokenProvider): void {
  provideToken = provider;
}

type UnauthorizedHandler = () => void;

let handleUnauthorized: UnauthorizedHandler = () => undefined;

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

function assertSafeApiPath(path: string): void {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(path)
  ) {
    throw new ApiError(
      0,
      "invalid_api_path",
      "O endereço interno da requisição é inválido.",
    );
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

  assertSafeApiPath(path);

  const headers: Record<string, string> = { Accept: "application/json" };
  const isFormData = options.body instanceof FormData;

  if (options.body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  const initialToken = options.anonymous ? null : await provideToken();
  if (!options.anonymous && !initialToken) {
    throw new ApiError(
      401,
      "session_missing",
      "Sua sessão não está pronta. Entre novamente.",
    );
  }

  async function request(token: string | null): Promise<Response> {
    const requestHeaders = { ...headers };
    if (token) requestHeaders.Authorization = `Bearer ${token}`;

    return fetch(`${env.apiBaseUrl}${path}`, {
      method: options.method ?? "GET",
      headers: requestHeaders,
      body: isFormData
        ? (options.body as FormData)
        : options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      ...(options.signal ? { signal: options.signal } : {}),
    });
  }

  let response: Response;
  try {
    response = await request(initialToken);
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

  let payload = await parseBody(response);

  if (response.status === 401 && !options.anonymous) {
    const refreshedToken = await provideToken({ forceRefresh: true }).catch(
      () => null,
    );

    if (refreshedToken && refreshedToken !== initialToken) {
      try {
        response = await request(refreshedToken);
        payload = await parseBody(response);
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
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !options.anonymous) {
      handleUnauthorized();
    }
    throw toApiError(response.status, payload);
  }

  return payload as T;
}
