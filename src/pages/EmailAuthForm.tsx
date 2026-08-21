import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "../auth/AuthProvider";
import { describeAuthError } from "../auth/errors";
import { safeReturnPath } from "../auth/security";

export function EmailAuthForm({
  requestedPath,
  onDone,
}: {
  requestedPath?: string;
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const { signInWithPassword } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);
    try {
      const status = await signInWithPassword(email, password);
      setPassword("");

      if (status === "mfa_required") {
        void navigate("/auth/mfa-challenge", {
          replace: true,
          state: { from: safeReturnPath(requestedPath) },
        });
        return;
      }

      onDone();
    } catch (cause) {
      setError(describeAuthError(cause, "Não foi possível entrar."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <Label htmlFor="authEmail">E-mail</Label>
        <Input
          id="authEmail"
          type="email"
          autoComplete="username"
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
        <Label htmlFor="authPassword">Senha</Label>
        <Input
          id="authPassword"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          disabled={busy}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "authPasswordError" : undefined}
          onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError(null);
          }}
        />
        {error ? (
          <p id="authPasswordError" className="field-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Entrando…" : "Entrar"}
      </Button>

      <div className="auth-form-links">
        <Link
          to="/auth/cadastro"
          state={{ from: requestedPath }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          Criar conta com e-mail
        </Link>
        <Link
          to="/auth/recover-password"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          Esqueci minha senha
        </Link>
      </div>
    </form>
  );
}
