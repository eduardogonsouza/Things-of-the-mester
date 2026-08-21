import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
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
import { describeAuthError } from "../auth/errors";
import { useAuth } from "../auth/AuthProvider";
import {
  describePasswordProblem,
  MIN_PASSWORD_LENGTH,
  safeReturnPath,
} from "../auth/security";
import { CenteredCard } from "./AppShell";

export function PasswordUpdatePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { status, updatePassword } = useAuth();
  const destination = safeReturnPath(
    (location.state as { from?: unknown } | null)?.from,
  );
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "mfa_required") {
    return (
      <Navigate
        to="/auth/mfa-challenge"
        replace
        state={{ from: "/auth/update-password" }}
      />
    );
  }

  async function handleSubmit(event: FormEvent) {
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
      await updatePassword(password);
      toast.success("Senha atualizada. As outras sessões foram encerradas.");
      void navigate(destination, { replace: true });
    } catch (cause) {
      setError(describeAuthError(cause, "Não foi possível atualizar a senha."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CenteredCard>
      <Card>
        <CardHeader>
          <CardTitle>Definir nova senha</CardTitle>
          <CardDescription>
            Use pelo menos {MIN_PASSWORD_LENGTH} caracteres e não reutilize a senha de outro serviço.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {status === "anonymous" || status === "disabled" ? (
            <div role="alert" className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Esta sessão de recuperação é inválida ou expirou.
              </p>
              <Link to="/auth/recover-password" className={buttonVariants()}>
                Solicitar outro link
              </Link>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="newPassword">Nova senha</Label>
                <Input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  required
                  autoFocus
                  value={password}
                  aria-invalid={error ? true : undefined}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError(null);
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPasswordConfirmation">Confirmar nova senha</Label>
                <Input
                  id="newPasswordConfirmation"
                  type="password"
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  required
                  value={confirmation}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "passwordUpdateError" : undefined}
                  onChange={(event) => {
                    setConfirmation(event.target.value);
                    if (error) setError(null);
                  }}
                />
                {error ? (
                  <p id="passwordUpdateError" className="field-error" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Atualizando…" : "Atualizar senha"}
              </Button>
            </form>
          )}
        </CardContent>
        <CardFooter>
          <Link to="/" className={buttonVariants({ variant: "ghost", className: "w-full" })}>
            Cancelar
          </Link>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
