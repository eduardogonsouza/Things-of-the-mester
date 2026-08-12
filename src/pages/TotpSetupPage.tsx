import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { verifyTotp } from "../api/auth";
import { ApiError } from "../api/client";
import type { RegisterResponse } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { CenteredCard } from "./AppShell";
import { TotpQrCode } from "./TotpQrCode";

interface SetupState {
  email?: string;
  enrollment?: RegisterResponse;
}

/**
 * Registro do autenticador logo apos criar a conta.
 *
 * Os codigos de recuperacao aparecem so aqui: o servidor guarda apenas hashes
 * e nao consegue mostra-los de novo. Sem eles e sem o autenticador, a conta
 * fica inacessivel.
 */
export function TotpSetupPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { applySession } = useAuth();

  const state = (location.state ?? {}) as SetupState;
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  // Acesso direto a URL, sem passar pelo cadastro, nao tem o que exibir.
  if (!state.email || !state.enrollment) {
    return <Navigate to="/" replace />;
  }

  const { email, enrollment } = state;

  async function handleActivate(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    try {
      const session = await verifyTotp(email, code);
      await applySession(session);
      toast.success("Conta criada e autenticador registrado.");
      void navigate("/dashboard", { replace: true });
    } catch (error) {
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
          <CardTitle>Registre o autenticador</CardTitle>
          <CardDescription>
            Escaneie o codigo com Google Authenticator, Authy ou equivalente e
            confirme com os seis digitos gerados.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <TotpQrCode
            qrCodeSvg={enrollment.qrCodeSvg}
            secret={enrollment.secret}
          />

          <Separator />

          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-medium">Codigos de recuperacao</h2>
              <p className="text-xs text-muted-foreground">
                Guarde em lugar seguro. Cada codigo permite trocar o
                autenticador uma vez, e eles nao serao exibidos novamente.
              </p>
            </div>

            <ul className="grid grid-cols-2 gap-2">
              {enrollment.recoveryCodes.map((recoveryCode) => (
                <li
                  key={recoveryCode}
                  className="rounded-md bg-muted px-3 py-2 text-center font-mono text-sm"
                >
                  {recoveryCode}
                </li>
              ))}
            </ul>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                void navigator.clipboard
                  .writeText(enrollment.recoveryCodes.join("\n"))
                  .then(() => {
                    setSaved(true);
                    toast.success("Codigos copiados.");
                  })
                  .catch(() => toast.error("Nao foi possivel copiar."));
              }}
            >
              Copiar codigos
            </Button>

            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={saved}
                onChange={(event) => setSaved(event.target.checked)}
                className="mt-0.5"
              />
              Guardei os codigos de recuperacao em lugar seguro.
            </label>
          </section>

          <Separator />

          <form className="space-y-4" onSubmit={handleActivate}>
            <div className="space-y-2">
              <Label htmlFor="code">Codigo do autenticador</Label>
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

            <Button type="submit" className="w-full" disabled={busy || !saved}>
              {busy ? "Ativando..." : "Ativar e entrar"}
            </Button>
            {!saved ? (
              <p className="text-center text-xs text-muted-foreground">
                Confirme que guardou os codigos antes de continuar.
              </p>
            ) : null}
          </form>
        </CardContent>
      </Card>
    </CenteredCard>
  );
}
