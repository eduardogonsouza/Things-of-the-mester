import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaDiscord } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { MdOutlineMail } from "react-icons/md";
import { Button } from "@/components/Button";
import { useAuth, type OAuthProvider } from "@/components/AuthProvider";
import { describeAuthError } from "@/helpers/auth/errors";
import { safeReturnPath } from "@/helpers/auth/security";
import { LogoMark } from "@/components/LogoMark";
import { env } from "@/helpers/env";
import { CenteredCard } from "@/components/PageShell";
import { EmailAuthForm } from "@/pages/login/components/EmailAuthForm";

const capabilities = [
  {
    label: "Cenas",
    copy: "Monte a sessão inteira antes e troque de mapa sem sair do jogo.",
  },
  {
    label: "Névoa",
    copy: "Pincele a revelação enquanto o grupo avança pelo corredor.",
  },
  {
    label: "Projeção",
    copy: "Uma segunda janela para a TV, sem nada que você guardou em segredo.",
  },
];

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
    <CenteredCard wide>
      <div className="mx-auto grid min-h-dvh w-full max-w-[1240px] items-center gap-14 px-6 py-14 lg:grid-cols-[1.15fr_minmax(360px,0.85fr)] lg:px-12">
        <section className="rise-in flex flex-col gap-9" aria-labelledby="login-title">
          <div className="flex items-center gap-3">
            <LogoMark size={22} className="text-paper" />
            <span className="font-cond text-lg leading-none font-bold tracking-[0.24em] text-paper uppercase">
              Mester
            </span>
          </div>

          <div className="flex flex-col gap-5">
            <p className="eyebrow text-tally-500">Cabine do mestre</p>
            <h1
              id="login-title"
              className="max-w-[16ch] font-cond text-4xl font-bold tracking-[-0.01em] text-paper uppercase"
            >
              Você decide o que a mesa vê
            </h1>
            <p className="max-w-[52ch] text-md text-ink-300">
              Prepare tudo em segredo, revele o mapa no ritmo da história e projete
              para o grupo só o que ele precisa enxergar agora.
            </p>
          </div>

          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
            {capabilities.map((item) => (
              <div key={item.label} className="flex flex-col gap-1.5 border-t border-line-soft pt-3">
                <dt className="eyebrow text-ink-200">{item.label}</dt>
                <dd className="text-sm text-ink-300">{item.copy}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          className="rise-in flex w-full flex-col gap-6 rounded-lg border border-line bg-ink-900 p-7 shadow-pop"
          style={{ animationDelay: "120ms" }}
          aria-labelledby="login-access"
        >
          <header className="flex flex-col gap-2">
            <hr className="hairline mb-1" />
            <p className="eyebrow text-ink-400">Acesso</p>
            <h2
              id="login-access"
              className="font-cond text-2xl font-bold tracking-[0.01em] text-paper uppercase"
            >
              Entrar
            </h2>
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
      </div>
    </CenteredCard>
  );
}
