interface AuthErrorShape {
  code: string;
  message: string;
  name: string;
  status: number | null;
}

interface AuthErrorRule {
  matches: (error: AuthErrorShape) => boolean;
  message: string;
}

const RULES: AuthErrorRule[] = [
  {
    matches: ({ code, message }) =>
      code === "invalid_credentials" ||
      message.includes("invalid login credentials"),
    message: "E-mail ou senha incorretos.",
  },
  {
    matches: ({ code, message }) =>
      code === "email_not_confirmed" || message.includes("email not confirmed"),
    message: "Confirme seu e-mail antes de entrar.",
  },
  {
    matches: ({ code, status }) =>
      code === "over_email_send_rate_limit" ||
      code === "over_request_rate_limit" ||
      status === 429,
    message:
      "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
  },
  {
    matches: ({ code, message }) =>
      code === "weak_password" || message.includes("password should be"),
    message: "Use uma senha mais forte, com pelo menos 12 caracteres.",
  },
  {
    matches: ({ code, message }) =>
      code === "same_password" || message.includes("same password"),
    message: "A nova senha precisa ser diferente da senha atual.",
  },
  {
    matches: ({ code, message }) =>
      code.includes("mfa") ||
      message.includes("challenge") ||
      message.includes("totp"),
    message:
      "O código do autenticador é inválido ou expirou. Gere um novo código e tente novamente.",
  },
  {
    matches: ({ message, name }) =>
      name === "AuthRetryableFetchError" ||
      name === "TypeError" ||
      message.includes("fetch") ||
      message.includes("network"),
    message:
      "Não foi possível falar com o serviço de autenticação. Verifique a conexão.",
  },
];

function readErrorShape(error: unknown): AuthErrorShape | null {
  if (typeof error !== "object" || error === null) return null;

  const candidate = error as Record<string, unknown>;
  return {
    code: typeof candidate.code === "string" ? candidate.code : "",
    message:
      typeof candidate.message === "string"
        ? candidate.message.toLowerCase()
        : "",
    name: typeof candidate.name === "string" ? candidate.name : "",
    status: typeof candidate.status === "number" ? candidate.status : null,
  };
}

function isOwnUserFacingError(
  error: unknown,
  shape: AuthErrorShape,
): error is Error {
  return (
    error instanceof Error &&
    shape.name === "Error" &&
    shape.code === "" &&
    shape.status === null &&
    shape.message.length > 0
  );
}

export function describeAuthError(
  error: unknown,
  fallback = "Não foi possível concluir a autenticação. Tente novamente.",
): string {
  const shape = readErrorShape(error);
  if (!shape) return fallback;

  const rule = RULES.find(({ matches }) => matches(shape));
  if (rule) return rule.message;

  return isOwnUserFacingError(error, shape) ? error.message : fallback;
}
