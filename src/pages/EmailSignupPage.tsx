import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
import { getSupabaseClient } from "../auth/supabaseClient";
import { CenteredCard } from "./AppShell";

const MIN_PASSWORD = 8;

export function EmailSignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const destination =
    (location.state as { from?: string } | null)?.from ?? "/dashboard";
  const supabase = getSupabaseClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function createAccount(event: FormEvent) {
    event.preventDefault();
    if (busy || !supabase) return;

    if (password.length < MIN_PASSWORD) {
      setError(`A senha precisa ter ao menos ${MIN_PASSWORD} caracteres.`);
      return;
    }

    setBusy(true);
    setError(null);

    void supabase.auth
      .signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/` },
      })
      .then(({ data, error: failure }) => {
        if (failure) {
          setError(
            failure.message.toLowerCase().includes("email")
              ? "O servidor não conseguiu enviar o e-mail de confirmação. Confira o SMTP do projeto."
              : "Não foi possível criar a conta.",
          );
          return;
        }

        if (data.session) {
          void navigate(destination, { replace: true });
          return;
        }

        setSent(true);
      })
      .finally(() => setBusy(false));
  }

  if (sent) {
    return (
      <CenteredCard>
        <Card>
          <CardHeader>
            <CardTitle>Confirme seu e-mail</CardTitle>
            <CardDescription>
              Enviamos um link de confirmação para{" "}
              <strong>{email.trim()}</strong>. Abra a mensagem e clique no link
              para entrar.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="guest-upload-success" role="status">
              <CloudUploadIcon size={28} />
              <p>Link enviado. Você já pode fechar esta aba.</p>
            </div>
          </CardContent>

          <CardFooter className="flex-col items-stretch gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSent(false);
                setError(null);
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
            Escolha um e-mail e uma senha de ao menos {MIN_PASSWORD} caracteres.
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
                minLength={MIN_PASSWORD}
                required
                value={password}
                aria-invalid={error ? true : undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError(null);
                }}
              />
              {error ? (
                <p className="field-error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Criando..." : "Criar conta"}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-2">
          <Link
            to="/"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Já tenho conta
          </Link>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
