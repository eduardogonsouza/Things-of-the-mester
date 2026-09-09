import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, buttonVariants } from "@/components/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/Card";
import { Input } from "@/components/Input";
import { Label } from "@/components/Label";
import { describeAuthError } from "@/helpers/auth/errors";
import { useAuth } from "@/components/AuthProvider";
import { CenteredCard } from "@/components/PageShell";

export function PasswordResetPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (cause) {
      setError(describeAuthError(cause, "Não foi possível solicitar a recuperação."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CenteredCard>
      <Card>
        <CardHeader>
          <CardTitle>Recuperar senha</CardTitle>
          <CardDescription>
            {sent
              ? "Se existir uma conta para esse endereço, você receberá um link seguro em instantes."
              : "Informe o e-mail da conta. Por segurança, a resposta não confirma se o endereço está cadastrado."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <p role="status" className="text-sm text-muted-foreground">
              Verifique também a pasta de spam. O link deve ser aberto neste navegador para concluir o fluxo PKCE.
            </p>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="recoveryEmail">E-mail</Label>
                <Input
                  id="recoveryEmail"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  required
                  value={email}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "recoveryError" : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError(null);
                  }}
                />
                {error ? (
                  <p id="recoveryError" className="text-sm text-alarm-400" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Enviando…" : "Enviar link de recuperação"}
              </Button>
            </form>
          )}
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-2">
          {sent ? (
            <Button type="button" variant="outline" onClick={() => setSent(false)}>
              Enviar novamente
            </Button>
          ) : null}
          <Link to="/" className={buttonVariants({ variant: "ghost" })}>
            Voltar para a entrada
          </Link>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
