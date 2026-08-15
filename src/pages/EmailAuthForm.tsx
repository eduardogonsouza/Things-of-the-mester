import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabaseClient } from "../auth/supabaseClient";

export function EmailAuthForm({
  requestedPath,
  onDone,
}: {
  requestedPath?: string;
  onDone: () => void;
}) {
  const supabase = getSupabaseClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy || !supabase) return;

    setBusy(true);
    setError(null);
    void supabase.auth
      .signInWithPassword({ email: email.trim(), password })
      .then(({ error: failure }) => {
        if (failure) {
          setError("E-mail ou senha incorretos.");
          return;
        }
        onDone();
      })
      .finally(() => setBusy(false));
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
        {busy ? "Entrando..." : "Entrar"}
      </Button>

      <Link
        to="/auth/cadastro"
        state={{ from: requestedPath }}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        Criar conta com e-mail
      </Link>
    </form>
  );
}
