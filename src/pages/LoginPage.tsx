import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaDiscord } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { login, register } from "../api/auth";
import { ApiError } from "../api/client";
import { useAuth, type OAuthProvider } from "../auth/AuthProvider";
import { LogoMark } from "../components/Icons";
import { env } from "../config/env";
import { CenteredCard } from "./AppShell";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedPath = (location.state as { from?: string } | null)?.from;
  const { signInWithProvider } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<
    "login" | "register" | OAuthProvider | null
  >(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleProvider(provider: OAuthProvider) {
    if (busy) return;
    setBusy(provider);
    setFormError(null);
    try {
      // Em caso de sucesso o navegador sai desta pagina para o provedor, entao
      // nao ha nada a fazer depois: quem volta ja chega com sessao.
      await signInWithProvider(provider);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Não foi possível entrar com esse provedor.",
      );
      setBusy(null);
    }
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const action = submitter?.value === "register" ? "register" : "login";
    setBusy(action);
    setFormError(null);
    try {
      if (action === "register") {
        const enrollment = await register(email.trim());
        void navigate("/auth/totp-setup?step=scan", {
          state: { email: email.trim(), enrollment, from: requestedPath },
        });
      } else {
        await login(email.trim());
        void navigate("/auth/totp-challenge", {
          state: { email: email.trim(), from: requestedPath },
        });
      }
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : action === "register"
            ? "Não foi possível criar a conta. Tente novamente."
            : "Não foi possível iniciar a entrada. Tente novamente.",
      );
    } finally {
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
                ? "Use seu e-mail e confirme a entrada pelo aplicativo autenticador. Nenhuma mensagem é enviada por e-mail."
                : "Este aplicativo está configurado apenas para uso local."}
            </CardDescription>
          </CardHeader>

          {env.remoteEnabled ? (
            <>
              <CardContent>
                <form className="space-y-4" onSubmit={handleAuth} noValidate={false}>
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      aria-invalid={formError ? true : undefined}
                      aria-describedby={formError ? "loginError" : undefined}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="mestre@exemplo.com"
                    />
                    {formError ? <p id="loginError" className="field-error" role="alert">{formError}</p> : null}
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button type="submit" value="login" disabled={busy !== null}>
                      {busy === "login" ? "Entrando…" : "Entrar"}
                    </Button>
                    <Button type="submit" value="register" variant="outline" disabled={busy !== null}>
                      {busy === "register" ? "Criando…" : "Criar conta"}
                    </Button>
                  </div>
                </form>

                <div className="login-divider" role="separator">
                  <span>ou</span>
                </div>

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
                </div>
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
