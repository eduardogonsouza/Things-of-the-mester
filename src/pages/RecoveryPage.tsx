import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
import { Separator } from "@/components/ui/separator";
import { recoverMfa, verifyTotp } from "../api/auth";
import { ApiError } from "../api/client";
import type { RecoverResponse } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { CenteredCard } from "./AppShell";
import { TotpQrCode } from "./TotpQrCode";

/**
 * Troca do autenticador com um codigo de recuperacao.
 *
 * Sao duas etapas na mesma tela: consumir o codigo para receber um segredo
 * novo e, em seguida, confirmar que o novo autenticador foi registrado.
 */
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

  async function handleRecover(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    try {
      setEnrollment(await recoverMfa(email, recoveryCode));
      toast.success("Codigo aceito. Registre o novo autenticador.");
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Nao foi possivel recuperar o acesso.",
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
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Nao foi possivel validar o codigo.",
      );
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
              ? "Escaneie o novo codigo e confirme com os seis digitos."
              : "Informe o e-mail da conta e um dos codigos de recuperacao guardados no cadastro."}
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
                Restam {enrollment.remainingRecoveryCodes} codigos de
                recuperacao.
              </p>

              <Separator />

              <form className="space-y-4" onSubmit={handleConfirm}>
                <div className="space-y-2">
                  <Label htmlFor="code">Codigo do novo autenticador</Label>
                  <Input
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="000000"
                  />
                </div>

                <Button type="submit" className="w-full" disabled={busy}>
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
                <Label htmlFor="recovery">Codigo de recuperacao</Label>
                <Input
                  id="recovery"
                  required
                  value={recoveryCode}
                  onChange={(event) => setRecoveryCode(event.target.value)}
                  placeholder="ABCD2345"
                  className="font-mono"
                />
              </div>

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Verificando..." : "Usar codigo de recuperacao"}
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter>
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            render={<Link to="/" />}
          >
            Voltar
          </Button>
        </CardFooter>
      </Card>
    </CenteredCard>
  );
}
