import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CloudUploadIcon } from "../components/Icons";
import { useAuth } from "../auth/AuthProvider";
import { describeAuthError } from "../auth/errors";
import {
  describePasswordProblem,
  MIN_PASSWORD_LENGTH,
  safeReturnPath,
} from "../auth/security";
import { CenteredCard } from "./AppShell";

const RESEND_COOLDOWN_SECONDS = 60;

export function EmailSignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedPath = (location.state as { from?: unknown } | null)?.from;
  const { signUpWithPassword, resendSignUpConfirmation } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const waiting = cooldown > 0;

  useEffect(() => {
    if (!waiting) return;

    const timer = window.setInterval(() => {
      setCooldown((value) => (value <= 1 ? 0 : value - 1));
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [waiting]);

  async function handleResend() {
    if (busy || waiting) return;

    setBusy(true);
    setError(null);
    try {
      await resendSignUpConfirmation(email, requestedPath);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast.success("Link reenviado. Confira a caixa de entrada e o spam.");
    } catch (cause) {
      setError(
        describeAuthError(cause, "Não foi possível reenviar o link agora."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function createAccount(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const problem = describePasswordProblem(password, confirmation);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const result = await signUpWithPassword(email, password, requestedPath);
      setPassword("");
      setConfirmation("");

      if (result.confirmationRequired) {
        setSent(true);
        setCooldown(RESEND_COOLDOWN_SECONDS);
        return;
      }

      if (result.status === "mfa_required") {
        void navigate("/auth/mfa-challenge", {
          replace: true,
          state: { from: safeReturnPath(requestedPath) },
        });
        return;
      }

      void navigate(safeReturnPath(requestedPath), { replace: true });
    } catch (cause) {
      setError(describeAuthError(cause, "Não foi possível criar a conta."));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <CenteredCard>
        <Card>
          <CardHeader>
            <CardTitle>Confirme seu e-mail</CardTitle>
            <CardDescription>
              Enviamos um link de confirmação para{" "}
              <strong>{email.trim()}</strong>. Abra a mensagem neste mesmo
              navegador para concluir a criação da conta.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="guest-upload-success" role="status">
              <CloudUploadIcon size={28} />
              <p>
                Link enviado — pode levar alguns minutos para chegar. Ele vale
                por tempo limitado, só pode ser usado uma vez e precisa ser
                aberto neste mesmo navegador.
              </p>
            </div>
            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : null}
          </CardContent>

          <CardFooter className="flex-col items-stretch gap-2">
            <Button
              type="button"
              disabled={busy || waiting}
              onClick={() => void handleResend()}
            >
              {busy
                ? "Reenviando…"
                : waiting
                  ? `Reenviar em ${cooldown}s`
                  : "Reenviar o link"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSent(false);
                setError(null);
                setCooldown(0);
              }}
            >
              Usar outro e-mail
            </Button>
            <Link
              to="/"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Voltar para a entrada
            </Link>
          </CardFooter>
        </Card>
      </CenteredCard>
    );
  }

  return (
    <CenteredCard>
      <Card>
        <CardHeader>
          <CardTitle>Criar conta</CardTitle>
          <CardDescription>
            Use um e-mail válido e uma senha de ao menos {MIN_PASSWORD_LENGTH}{" "}
            caracteres, combinando letras e números.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form className="space-y-4" onSubmit={createAccount}>
            <div className="space-y-2">
              <Label htmlFor="signupEmail">E-mail</Label>
              <Input
                id="signupEmail"
                type="email"
                autoComplete="username"
                autoFocus
                required
                value={email}
                disabled={busy}
                aria-invalid={error ? true : undefined}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="mestre@exemplo.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="signupPassword">Senha</Label>
              <Input
                id="signupPassword"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={password}
                disabled={busy}
                aria-invalid={error ? true : undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError(null);
                }}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="signupPasswordConfirmation">Confirmar senha</Label>
              <Input
                id="signupPasswordConfirmation"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={confirmation}
                disabled={busy}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "signupError" : undefined}
                onChange={(event) => {
                  setConfirmation(event.target.value);
                  if (error) setError(null);
                }}
              />
              {error ? (
                <p id="signupError" className="field-error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Criando…" : "Criar conta"}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-2">
          <Link
            to="/"
            state={{ from: requestedPath }}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Já tenho conta
          </Link>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
