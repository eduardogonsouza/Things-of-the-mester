import { parseAuthFlowKind, type AuthFlowKind } from "@/helpers/auth/flowStorage";
import { isSafeAuthorizationCode } from "@/helpers/auth/security";

export type EmailLinkType =
  | "signup"
  | "invite"
  | "magiclink"
  | "recovery"
  | "email_change"
  | "email";

const EMAIL_LINK_TYPES = new Set<string>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

const TOKEN_HASH_PATTERN = /^[A-Za-z0-9._~-]{16,512}$/;
const PKCE_TOKEN_PREFIX = "pkce_";

export type AuthCallbackParams =
  | { kind: "code"; code: string; flowId: string | null; intent: AuthFlowKind }
  | {
      kind: "email-token";
      tokenHash: string;
      type: EmailLinkType;
      flowId: string | null;
    }
  | { kind: "implicit" }
  | { kind: "failed"; message: string }
  | { kind: "empty" };

const EXPIRED_MESSAGE =
  "Este link expirou ou já foi usado. Peça um novo e abra-o em seguida.";
const DENIED_MESSAGE =
  "O provedor recusou a autenticação ou o link deixou de ser válido.";
const UPSTREAM_MESSAGE =
  "O serviço de autenticação falhou ao processar o link. Tente novamente em instantes.";
const GENERIC_MESSAGE = "Este retorno de autenticação não pôde ser validado.";
const PKCE_TEMPLATE_MESSAGE =
  "O link do e-mail aponta direto para esta página, mas o cadastro usa PKCE. Configure o template do Supabase para usar {{ .ConfirmationURL }}.";

function describeCallbackFailure(rawCode: string): string {
  const code = rawCode.toLowerCase();
  if (code.includes("expired") || code.includes("otp_expired")) {
    return EXPIRED_MESSAGE;
  }
  if (code.includes("access_denied") || code.includes("unauthorized")) {
    return DENIED_MESSAGE;
  }
  if (code.includes("server_error") || code.includes("unexpected")) {
    return UPSTREAM_MESSAGE;
  }
  return GENERIC_MESSAGE;
}

function toParams(value: string, separator: string): URLSearchParams {
  return new URLSearchParams(
    value.startsWith(separator) ? value.slice(1) : value,
  );
}

export function readAuthCallbackParams(
  search: string,
  hash: string,
): AuthCallbackParams {
  const query = toParams(search, "?");
  const fragment = toParams(hash, "#");
  const fromEither = (name: string) => query.get(name) ?? fragment.get(name);

  const failure = fromEither("error_code") ?? fromEither("error");
  if (failure) {
    return { kind: "failed", message: describeCallbackFailure(failure) };
  }

  const flowId = query.get("flow");

  const code = query.get("code");
  if (code) {
    return isSafeAuthorizationCode(code)
      ? {
          kind: "code",
          code,
          flowId,
          intent: parseAuthFlowKind(query.get("intent")),
        }
      : { kind: "failed", message: GENERIC_MESSAGE };
  }

  const tokenHash = fromEither("token_hash") ?? fromEither("token");
  const type = fromEither("type");

  if (tokenHash?.startsWith(PKCE_TOKEN_PREFIX)) {
    return { kind: "failed", message: PKCE_TEMPLATE_MESSAGE };
  }

  if (
    tokenHash &&
    TOKEN_HASH_PATTERN.test(tokenHash) &&
    type &&
    EMAIL_LINK_TYPES.has(type)
  ) {
    return {
      kind: "email-token",
      tokenHash,
      type: type as EmailLinkType,
      flowId,
    };
  }

  if (fragment.get("access_token")) {
    return { kind: "implicit" };
  }

  return { kind: "empty" };
}
