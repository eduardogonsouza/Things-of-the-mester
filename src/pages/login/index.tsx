import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaDiscord } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { MdOutlineMail } from "react-icons/md";
import { Button } from "@/components/Button";
import { useAuth, type OAuthProvider } from "@/components/AuthProvider";
import { describeAuthError } from "@/helpers/auth/errors";
import { safeReturnPath } from "@/helpers/auth/security";
import { env } from "@/helpers/env";
import { CenteredCard } from "@/components/PageShell";
import { EmailAuthForm } from "@/pages/login/components/EmailAuthForm";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedPath = (location.state as { from?: string } | null)?.from;
  const { signInWithProvider } = useAuth();
  const [emailOpen, setEmailOpen] = useState(false);
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleProvider(provider: OAuthProvider) {
    if (busy) return;
    setBusy(provider);
    setFormError(null);
    try {
      await signInWithProvider(provider, requestedPath);
    } catch (error) {
      setFormError(
        describeAuthError(error, "Não foi possível entrar com esse provedor."),
      );
      setBusy(null);
    }
  }

  return (
    <CenteredCard>
      <section
        className="flex w-full flex-col gap-6 rounded-xl bg-ink-900 p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),inset_0_0_0_1px_rgba(255,255,255,0.07),0_28px_64px_-20px_rgba(0,0,0,0.95)]"
        aria-labelledby="login-access"
      >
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
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="justify-start gap-3"
                  disabled={busy !== null}
                  onClick={() => void handleProvider("google")}
                >
                  <FcGoogle size={17} aria-hidden="true" />
                  {busy === "google" ? "Abrindo o Google…" : "Continuar com Google"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="justify-start gap-3"
                  disabled={busy !== null}
                  onClick={() => void handleProvider("discord")}
                >
                  <FaDiscord size={17} color="#5865F2" aria-hidden="true" />
                  {busy === "discord" ? "Abrindo o Discord…" : "Continuar com Discord"}
                </Button>
                {emailOpen ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="justify-start gap-3"
                    disabled={busy !== null}
                    onClick={() => setEmailOpen(true)}
                  >
                    <MdOutlineMail size={17} aria-hidden="true" />
                    Continuar com e-mail
                  </Button>
                )}
              </div>

              {formError ? (
                <p
                  role="alert"
                  className="rounded-md border border-alarm-500/40 bg-alarm-soft px-3 py-2 text-sm text-alarm-400"
                >
                  {formError}
                </p>
              ) : null}

              {emailOpen ? (
                <div className="flex flex-col gap-5">
                  <div className="flex items-center gap-3" role="separator">
                    <span className="h-px flex-1 bg-line-soft" />
                    <span className="eyebrow text-ink-500">e-mail</span>
                    <span className="h-px flex-1 bg-line-soft" />
                  </div>
                  <EmailAuthForm
                    requestedPath={requestedPath}
                    onDone={() =>
                      void navigate(safeReturnPath(requestedPath), { replace: true })
                    }
                  />
                </div>
              ) : null}
            </div>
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
