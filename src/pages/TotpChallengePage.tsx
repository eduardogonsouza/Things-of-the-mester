import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { verifyTotp } from "../api/auth";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { CenteredCard } from "./AppShell";

/**
 * Desafio do autenticador.
 *
 * Uma falha aqui nao distingue e-mail inexistente de codigo errado: e o mesmo
 * erro generico nos dois casos, para nao revelar quais contas existem.
 */
export function TotpChallengePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { applySession } = useAuth();

  const email = (location.state as { email?: string } | null)?.email;
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  if (!email) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy || !email) return;

    setBusy(true);
    try {
      const session = await verifyTotp(email, code);
      await applySession(session);
      void navigate("/dashboard", { replace: true });
    } catch (error) {
      setCode("");
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Nao foi possivel autenticar.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <CenteredCard>
      <Card>
        <CardHeader>
          <CardTitle>Codigo do autenticador</CardTitle>
          <CardDescription>
            Informe os seis digitos gerados para <strong>{email}</strong>.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="code">Codigo</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                autoFocus
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="000000"
              />
            </div>

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Verificando..." : "Entrar"}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-2">
          <Button
            variant="ghost"
            size="sm"
            render={<Link to="/auth/recovery" state={{ email }} />}
          >
            Perdi meu autenticador
          </Button>
          <Button variant="ghost" size="sm" render={<Link to="/" />}>
            Usar outro e-mail
          </Button>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
