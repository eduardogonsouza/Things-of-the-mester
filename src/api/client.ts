import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
} from "axios";
import { env } from "@/helpers/env";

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

function parsePayload(raw: unknown): unknown {
  if (typeof raw !== "string") return raw ?? undefined;
  if (raw.length === 0) return undefined;

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

const http: AxiosInstance = axios.create({
  adapter: "fetch",
  responseType: "text",
  transformResponse: [(raw: unknown) => parsePayload(raw)],
  validateStatus: () => true,
  fetchOptions: {
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  },
});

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

function contentTypeFor(body: unknown): string | false {
  return body === undefined || body instanceof FormData
    ? false
    : "application/json";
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

  const headers: Record<string, string | false> = {
    Accept: "application/json",
    "Content-Type": contentTypeFor(options.body),
  };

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

  async function request(token: string | null): Promise<AxiosResponse<unknown>> {
    const config: AxiosRequestConfig = {
      url: `${env.apiBaseUrl}${path}`,
      method: options.method ?? "GET",
      headers: token ? { ...headers, Authorization: `Bearer ${token}` } : headers,
      ...(options.body === undefined ? {} : { data: options.body }),
      ...(options.signal ? { signal: options.signal } : {}),
    };

    try {
      return await http.request(config);
    } catch (error) {
      if (axios.isCancel(error)) throw error;
      throw new ApiError(
        0,
        "network_error",
        "Nao foi possivel falar com o servidor. Verifique a conexao.",
      );
    }
  }

  let response = await request(initialToken);

  if (response.status === 401 && !options.anonymous) {
    const refreshedToken = await provideToken({ forceRefresh: true }).catch(
      () => null,
    );

    if (refreshedToken && refreshedToken !== initialToken) {
      response = await request(refreshedToken);
    }
  }

  if (response.status < 200 || response.status >= 300) {
    if (response.status === 401 && !options.anonymous) {
      handleUnauthorized();
    }
    throw toApiError(response.status, response.data);
  }

  return response.data as T;
}
