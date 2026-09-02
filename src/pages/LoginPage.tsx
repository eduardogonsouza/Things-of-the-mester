import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaDiscord } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { MdOutlineMail } from "react-icons/md";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAuth, type OAuthProvider } from "../auth/AuthProvider";
import { describeAuthError } from "../auth/errors";
import { safeReturnPath } from "../auth/security";
import { LogoMark } from "../components/Icons";
import { env } from "../config/env";
import { CenteredCard } from "./AppShell";
import { EmailAuthForm } from "./components/EmailAuthForm";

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
      <div className="login-layout">
        <section className="login-brand" aria-labelledby="login-brand-title">
          <div className="login-logo"><LogoMark size={34} /></div>
          <p className="eyebrow">MESTER TABLETOP</p>
          <h1 id="login-brand-title">Sua história, visível na mesa.</h1>
          <p>Prepare mapas, organize tokens e revele a aventura no ritmo do grupo — tudo em uma interface focada no jogo.</p>
          <ul>
            <li>Editor visual com cenas e névoa de guerra</li>
            <li>Tela separada para monitor ou projetor</li>
            <li>Modo local disponível sem cadastro</li>
          </ul>
        </section>

        <Card className="login-card">
          <CardHeader>
            <p className="eyebrow">ACESSO DO MESTRE</p>
            <h2 className="auth-card-title">Entre na sua conta</h2>
            <CardDescription>
              {env.remoteEnabled
                ? "Entre com Google, Discord ou seu e-mail e senha."
                : "Este aplicativo está configurado apenas para uso local."}
            </CardDescription>
          </CardHeader>

          {env.remoteEnabled ? (
            <>
              <CardContent>
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void handleProvider("google")}
                  >
                    <FcGoogle size={18} aria-hidden="true" />
                    {busy === "google" ? "Abrindo o Google…" : "Entrar com Google"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void handleProvider("discord")}
                  >
                    <FaDiscord size={18} color="#5865F2" aria-hidden="true" />
                    {busy === "discord" ? "Abrindo o Discord…" : "Entrar com Discord"}
                  </Button>

                  {emailOpen ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy !== null}
                      onClick={() => setEmailOpen(true)}
                    >
                      <MdOutlineMail size={18} aria-hidden="true" />
                      Entrar com e-mail
                    </Button>
                  )}
                </div>

                {formError ? (
                  <p className="field-error" role="alert">
                    {formError}
                  </p>
                ) : null}

                {emailOpen ? (
                  <>
                    <div className="login-divider" role="separator">
                      <span>ou com e-mail</span>
                    </div>
                    <EmailAuthForm
                      requestedPath={requestedPath}
                      onDone={() =>
                        void navigate(safeReturnPath(requestedPath), {
                          replace: true,
                        })
                      }
                    />
                  </>
                ) : null}
              </CardContent>
              <Separator />
            </>
          ) : null}

          <CardFooter className="flex-col items-stretch gap-3 pt-6">
            <Button variant={env.remoteEnabled ? "ghost" : "default"} onClick={() => void navigate("/guest")}>
              Abrir uma mesa rápida
            </Button>
            <p className="text-center text-ui-xs text-text-secondary">
              Sem cadastro: uma mesa guardada apenas neste navegador e disponível sem conexão.
            </p>
          </CardFooter>
        </Card>
      </div>
    </CenteredCard>
  );
}
