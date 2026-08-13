import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { verifyTotp } from "../api/auth";
import { ApiError } from "../api/client";
import type { ApiSession, RegisterResponse } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { DownloadIcon } from "../components/Icons";
import { OtpField, type OtpFieldHandle } from "../components/OtpField";
import { CenteredCard } from "./AppShell";
import { TotpQrCode } from "./TotpQrCode";

interface SetupState {
  email?: string;
  enrollment?: RegisterResponse;
  from?: string;
}

interface PersistedSetup extends SetupState {
  session?: ApiSession;
}

const SETUP_STORAGE_KEY = "mester:totp-setup";

function readPersistedSetup(): PersistedSetup {
  try {
    return JSON.parse(sessionStorage.getItem(SETUP_STORAGE_KEY) ?? "{}") as PersistedSetup;
  } catch {
    return {};
  }
}

function savePersistedSetup(value: PersistedSetup) {
  sessionStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(value));
}

function downloadRecoveryCodes(email: string, codes: string[]) {
  const blob = new Blob([
    `Mester Tabletop — códigos de recuperação\nConta: ${email}\n\n${codes.join("\n")}\n\nCada código só pode ser usado uma vez.\n`,
  ], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "mester-codigos-recuperacao.txt";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function TotpSetupPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { applySession } = useAuth();
  const incoming = (location.state ?? {}) as SetupState;
  const persisted = readPersistedSetup();
  const setup = incoming.email && incoming.enrollment ? incoming : persisted;
  const step = searchParams.get("step") === "recovery" ? "recovery" : "scan";
  const [session, setSession] = useState<ApiSession | null>(persisted.session ?? null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const otpRef = useRef<OtpFieldHandle>(null);

  useEffect(() => {
    if (incoming.email && incoming.enrollment) {
      savePersistedSetup({ ...incoming, session: persisted.session });
    }
    if (!searchParams.has("step")) {
      setSearchParams({ step: "scan" }, { replace: true });
    }
  }, []);

  if (!setup.email || !setup.enrollment) {
    return <Navigate to="/" replace />;
  }

  const { email, enrollment } = setup;

  async function handleConfirmCode(event: FormEvent) {
    event.preventDefault();
    if (busy || code.length !== 6) return;
    setBusy(true);
    try {
      const nextSession = await verifyTotp(email, code);
      setSession(nextSession);
      savePersistedSetup({ ...setup, session: nextSession });
      setSearchParams({ step: "recovery" }, { replace: true });
    } catch (error) {
      setCode("");
      setCodeError(error instanceof ApiError ? error.message : "Não foi possível validar o código.");
      window.requestAnimationFrame(() => otpRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  async function handleEnter() {
    if (busy || !session) return;
    setBusy(true);
    try {
      await applySession(session);
      sessionStorage.removeItem(SETUP_STORAGE_KEY);
      toast.success("Conta criada e autenticador registrado.");
      const destination = setup.from?.startsWith("/") ? setup.from : "/dashboard";
      void navigate(destination, { replace: true });
    } catch {
      toast.error("A conta foi criada, mas a sessão não pôde ser aberta. Entre novamente pela tela inicial.");
    } finally {
      setBusy(false);
    }
  }

  function printCodes() {
    const popup = window.open("", "mester-recovery-codes", "width=640,height=720");
    if (!popup) {
      toast.error("O navegador bloqueou a janela de impressão.");
      return;
    }
    popup.document.write(`<!doctype html><html lang="pt-BR"><title>Códigos de recuperação</title><body><h1>Mester Tabletop</h1><p>${email}</p><ol>${enrollment.recoveryCodes.map((value) => `<li><code>${value}</code></li>`).join("")}</ol><p>Cada código só pode ser usado uma vez.</p><script>window.print()<\/script></body></html>`);
    popup.document.close();
    setSaved(true);
  }

  return (
    <CenteredCard>
      <Card aria-live="polite">
        <CardHeader>
          <p className="text-ui-xs font-medium text-text-secondary">Passo {step === "scan" ? 1 : 2} de 2</p>
          <Progress value={step === "scan" ? 50 : 100} aria-label={`Passo ${step === "scan" ? 1 : 2} de 2`} />
          <h1 className="auth-card-title">
            {step === "scan" ? "Registre o autenticador" : "Guarde os códigos de recuperação"}
          </h1>
          <CardDescription>
            {step === "scan"
              ? "Escaneie o código com seu aplicativo autenticador e confirme com os seis dígitos gerados."
              : "Eles são a única forma de recuperar a conta se você perder o autenticador e não serão exibidos novamente."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {step === "scan" ? (
            <>
              <TotpQrCode qrCodeSvg={enrollment.qrCodeSvg} secret={enrollment.secret} />
              <form className="space-y-4" onSubmit={handleConfirmCode}>
                <OtpField
                  ref={otpRef}
                  id="setupCode"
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
                  {busy ? "Confirmando…" : "Confirmar código"}
                </Button>
              </form>
            </>
          ) : (
            <>
              <ul className="recovery-code-grid">
                {enrollment.recoveryCodes.map((recoveryCode) => (
                  <li key={recoveryCode}><code>{recoveryCode}</code></li>
                ))}
              </ul>

              <div className="recovery-actions">
                <Button type="button" variant="outline" onClick={() => {
                  void navigator.clipboard.writeText(enrollment.recoveryCodes.join("\n")).then(() => {
                    setSaved(true);
                    toast.success("Códigos copiados.");
                  }).catch(() => toast.error("Não foi possível copiar."));
                }}>Copiar códigos</Button>
                <Button type="button" variant="outline" onClick={() => {
                  downloadRecoveryCodes(email, enrollment.recoveryCodes);
                  setSaved(true);
                }}><DownloadIcon size={16} /> Baixar</Button>
                <Button type="button" variant="outline" onClick={printCodes}>Imprimir</Button>
              </div>

              <label className="recovery-confirmation">
                <Checkbox checked={saved} onCheckedChange={(checked) => setSaved(checked === true)} />
                <span>Guardei os códigos em um lugar seguro.</span>
              </label>

              <Button type="button" className="w-full" disabled={busy || !saved || !session} onClick={() => void handleEnter()}>
                {busy ? "Entrando…" : "Entrar no aplicativo"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </CenteredCard>
  );
}
