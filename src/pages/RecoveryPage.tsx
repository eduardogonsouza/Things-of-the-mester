import { useRef, useState, type FormEvent } from "react";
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
import { Separator } from "@/components/ui/separator";
import { recoverMfa, verifyTotp } from "../api/auth";
import { ApiError } from "../api/client";
import type { RecoverResponse } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { OtpField, type OtpFieldHandle } from "../components/OtpField";
import { CenteredCard } from "./AppShell";
import { TotpQrCode } from "./TotpQrCode";

export function RecoveryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { applySession } = useAuth();

  const [email, setEmail] = useState(
    (location.state as { email?: string } | null)?.email ?? "",
  );
  const [recoveryCode, setRecoveryCode] = useState("");
  const [enrollment, setEnrollment] = useState<RecoverResponse | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const otpRef = useRef<OtpFieldHandle>(null);

  async function handleRecover(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    try {
      setEnrollment(await recoverMfa(email, recoveryCode));
      toast.success("Código aceito. Registre o novo autenticador.");
    } catch (error) {
      setRecoveryError(
        error instanceof ApiError
          ? error.message
          : "Não foi possível recuperar o acesso.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    try {
      const session = await verifyTotp(email, code);
      await applySession(session);
      toast.success("Autenticador substituido.");
      void navigate("/dashboard", { replace: true });
    } catch (error) {
      setCode("");
      setCodeError(
        error instanceof ApiError
          ? error.message
          : "Não foi possível validar o código.",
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
          <CardTitle>Recuperar acesso</CardTitle>
          <CardDescription>
            {enrollment
              ? "Escaneie o novo código e confirme com os seis dígitos."
              : "Informe o e-mail da conta e um dos códigos de recuperação guardados no cadastro."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {enrollment ? (
            <>
              <TotpQrCode
                qrCodeSvg={enrollment.qrCodeSvg}
                secret={enrollment.secret}
              />

              <p className="text-center text-xs text-muted-foreground">
                Restam {enrollment.remainingRecoveryCodes} códigos de
                recuperação.
              </p>

              <Separator />

              <form className="space-y-4" onSubmit={handleConfirm}>
                <OtpField
                  ref={otpRef}
                  id="recoveryTotp"
                  label="Código do novo autenticador"
                  value={code}
                  error={codeError}
                  disabled={busy}
                  onChange={(next) => {
                    setCode(next);
                    if (codeError) setCodeError(null);
                  }}
                />

                <Button type="submit" className="w-full" disabled={busy || code.length !== 6}>
                  {busy ? "Confirmando..." : "Confirmar e entrar"}
                </Button>
              </form>
            </>
          ) : (
            <form className="space-y-4" onSubmit={handleRecover}>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="mestre@exemplo.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="recovery">Código de recuperação</Label>
                <Input
                  id="recovery"
                  required
                  value={recoveryCode}
                  aria-invalid={recoveryError ? true : undefined}
                  aria-describedby={recoveryError ? "recoveryCodeError" : undefined}
                  onChange={(event) => {
                    setRecoveryCode(event.target.value);
                    if (recoveryError) setRecoveryError(null);
                  }}
                  placeholder="ABCD2345"
                  className="font-mono"
                />
                {recoveryError ? <p id="recoveryCodeError" className="field-error">{recoveryError}</p> : null}
              </div>

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Verificando…" : "Usar código de recuperação"}
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter>
          <Link
            to="/"
            className={buttonVariants({ variant: "ghost", size: "sm", className: "w-full" })}
          >
            Voltar
          </Link>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
