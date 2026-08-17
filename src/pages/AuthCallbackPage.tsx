import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth, type AuthStatus } from "../auth/AuthProvider";
import {
  readAuthCallbackParams,
  type EmailLinkType,
} from "../auth/callbackParams";
import { describeAuthError } from "../auth/errors";
import { consumeAuthFlow } from "../auth/flowStorage";
import { safeReturnPath } from "../auth/security";
import { CenteredCard } from "./AppShell";

const EMPTY_MESSAGE =
  "Este endereço não carrega um retorno de autenticação. Abra o link do e-mail diretamente, sem editar a URL.";
const IMPLICIT_MESSAGE =
  "O link veio no formato antigo, com a sessão embutida no endereço. Configure o template de e-mail do Supabase para apontar para /auth/callback com token_hash.";

function emailLinkDestination(
  type: EmailLinkType,
  flowId: string | null,
): string {
  if (type === "recovery") return "/auth/update-password";

  const flow = flowId ? consumeAuthFlow(flowId, "signup") : null;
  return safeReturnPath(flow?.returnTo);
}

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { completeAuthCallback, completeEmailLink } = useAuth();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = readAuthCallbackParams(
      window.location.search,
      window.location.hash,
    );
    window.history.replaceState(window.history.state, "", "/auth/callback");

    const goTo = (destination: string, status: AuthStatus) => {
      if (status === "mfa_required") {
        void navigate("/auth/mfa-challenge", {
          replace: true,
          state: { from: destination },
        });
        return;
      }
      void navigate(destination, { replace: true });
    };

    const fail = (cause: unknown) => {
      setError(
        describeAuthError(
          cause,
          "Não foi possível validar o retorno. O link pode ter expirado ou já ter sido usado.",
        ),
      );
    };

    if (params.kind === "failed") {
      setError(params.message);
      return;
    }
    if (params.kind === "implicit") {
      setError(IMPLICIT_MESSAGE);
      return;
    }
    if (params.kind === "empty") {
      setError(EMPTY_MESSAGE);
      return;
    }

    if (params.kind === "code") {
      void completeAuthCallback(params.code, params.flowId, params.intent)
        .then((result) => goTo(result.returnTo, result.status))
        .catch(fail);
      return;
    }

    const destination = emailLinkDestination(params.type, params.flowId);
    void completeEmailLink(params.tokenHash, params.type)
      .then((status) => goTo(destination, status))
      .catch(fail);
  }, [completeAuthCallback, completeEmailLink, navigate]);

  return (
    <CenteredCard>
      <Card aria-live="polite">
        <CardHeader>
          <CardTitle>
            {error ? "A entrada não foi concluída" : "Concluindo a entrada"}
          </CardTitle>
          <CardDescription>
            {error ?? "Estamos validando o retorno seguro do provedor…"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!error ? (
            <div className="state-loading is-list" role="status">
              <span className="sr-only">Validando sessão…</span>
            </div>
          ) : null}
        </CardContent>
        {error ? (
          <CardFooter className="flex-col items-stretch gap-2">
            <Link to="/" replace className={buttonVariants()}>
              Voltar para a entrada
            </Link>
            <Link
              to="/auth/recover-password"
              className={buttonVariants({ variant: "ghost" })}
            >
              Pedir um novo link
            </Link>
          </CardFooter>
        ) : null}
      </Card>
    </CenteredCard>
  );
}
