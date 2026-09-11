import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { buttonVariants } from "@/components/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/Card";
import { useAuth } from "@/components/AuthProvider";
import {
  readAuthCallbackParams,
  type EmailLinkType,
} from "@/helpers/auth/callbackParams";
import { describeAuthError } from "@/helpers/auth/errors";
import { consumeAuthFlow } from "@/helpers/auth/flowStorage";
import { returnPathAfterSignIn } from "@/helpers/pendingInvite";
import { CenteredCard } from "@/components/PageShell";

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
  return returnPathAfterSignIn(flow?.returnTo);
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

    const goTo = (destination: string) => {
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
        .then((result) => goTo(result.returnTo))
        .catch(fail);
      return;
    }

    const destination = emailLinkDestination(params.type, params.flowId);
    void completeEmailLink(params.tokenHash, params.type)
      .then(() => goTo(destination))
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
            <div className="flex items-center gap-2.5" role="status">
              <span className="tally-pulse size-1.5 rounded-full bg-tally-500" />
              <span className="eyebrow text-ink-400">Validando sessão</span>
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
