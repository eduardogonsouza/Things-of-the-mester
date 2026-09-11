import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/Button";
import { CenteredCard } from "@/components/PageShell";
import { SignInOptions } from "@/components/SignInOptions";
import { AUTH_PANEL } from "@/components/surfaces";
import { env } from "@/helpers/env";
import { returnPathAfterSignIn } from "@/helpers/pendingInvite";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = returnPathAfterSignIn(
    (location.state as { from?: unknown } | null)?.from,
  );

  return (
    <CenteredCard>
      <section className={AUTH_PANEL} aria-labelledby="login-access">
        <header className="flex flex-col gap-2">
          <h1
            id="login-access"
            className="font-cond text-2xl font-bold tracking-[0.01em] text-paper uppercase"
          >
            Entrar
          </h1>
          <p className="text-sm text-ink-300">
            {env.remoteEnabled
              ? "Suas campanhas, bibliotecas e mesas ficam salvas na conta."
              : "Este aplicativo está configurado apenas para uso local."}
          </p>
        </header>

        {env.remoteEnabled ? (
          <SignInOptions
            returnTo={returnTo}
            onSignedIn={() => void navigate(returnTo, { replace: true })}
          />
        ) : null}

        <div className="flex flex-col gap-2.5 border-t border-line-soft pt-5">
          <Button
            variant={env.remoteEnabled ? "outline" : "tally"}
            size="lg"
            onClick={() => void navigate("/guest")}
          >
            Abrir mesa rápida
          </Button>
          <p className="text-xs text-ink-400">
            Sem conta. Fica guardada só neste navegador e funciona offline.
          </p>
        </div>
      </section>
    </CenteredCard>
  );
}
