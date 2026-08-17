import { useRef, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { describeAuthError } from "../auth/errors";
import { useAuth } from "../auth/AuthProvider";
import { safeReturnPath } from "../auth/security";
import { OtpField, type OtpFieldHandle } from "../components/OtpField";
import { CenteredCard } from "./AppShell";

export function MfaChallengePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { status, email, signOut, verifyMfa } = useAuth();
  const destination = safeReturnPath(
    (location.state as { from?: unknown } | null)?.from,
  );
  const otpRef = useRef<OtpFieldHandle>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "authenticated") {
    return <Navigate to={destination} replace />;
  }
  if (status === "anonymous" || status === "disabled") {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy || code.length !== 6) return;

    setBusy(true);
    setError(null);
    try {
      await verifyMfa(code);
      void navigate(destination, { replace: true });
    } catch (cause) {
      setCode("");
      setError(describeAuthError(cause));
      window.requestAnimationFrame(() => otpRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  return (
    <CenteredCard>
      <Card>
        <CardHeader>
          <CardTitle>Verificação em duas etapas</CardTitle>
          <CardDescription>
            Digite o código de seis dígitos do autenticador
            {email ? <> para <strong>{email}</strong></> : null}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <OtpField
              ref={otpRef}
              id="mfaCode"
              value={code}
              error={error}
              disabled={busy}
              autoFocus
              onChange={(next) => {
                setCode(next);
                if (error) setError(null);
              }}
            />
            <Button
              type="submit"
              className="w-full"
              disabled={busy || code.length !== 6}
            >
              {busy ? "Verificando…" : "Verificar e continuar"}
            </Button>
          </form>
        </CardContent>
        <CardFooter>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={busy}
            onClick={() => {
              void signOut().finally(() => navigate("/", { replace: true }));
            }}
          >
            Entrar com outra conta
          </Button>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
