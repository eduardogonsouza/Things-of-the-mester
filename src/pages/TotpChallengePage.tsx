import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { verifyTotp } from "../api/auth";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { OtpField, type OtpFieldHandle } from "../components/OtpField";
import { CenteredCard } from "./AppShell";

export function TotpChallengePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { applySession } = useAuth();

  const routeState = location.state as { email?: string; from?: string } | null;
  const email = routeState?.email;
  const destination = routeState?.from?.startsWith("/") ? routeState.from : "/dashboard";
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const otpRef = useRef<OtpFieldHandle>(null);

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
      void navigate(destination, { replace: true });
    } catch (error) {
      setCode("");
      setCodeError(
        error instanceof ApiError
          ? error.message
          : "Não foi possível autenticar.",
      );
      window.requestAnimationFrame(() => otpRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  return (
    <CenteredCard>
      <Card>
        <CardHeader>
          <CardTitle>Código do autenticador</CardTitle>
          <CardDescription>
            Informe os seis digitos gerados para <strong>{email}</strong>.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <OtpField
              ref={otpRef}
              id="code"
              autoFocus
              value={code}
              error={codeError}
              disabled={busy}
              onChange={(next) => {
                setCode(next);
                if (codeError) setCodeError(null);
              }}
            />

            <Button type="submit" className="w-full" disabled={busy || code.length !== 6}>
              {busy ? "Verificando..." : "Entrar"}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-2">
          <Link
            to="/auth/recovery"
            state={{ email, from: destination }}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Perdi meu autenticador
          </Link>
          <Link to="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Usar outro e-mail
          </Link>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
