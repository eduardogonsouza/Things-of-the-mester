import {
  useCallback,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import type { Factor } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "../auth/AuthProvider";
import { describeAuthError } from "../auth/errors";
import {
  cancelTotpEnrollment,
  confirmTotpEnrollment,
  readMfaState,
  removeTotpFactor,
  startTotpEnrollment,
  type TotpEnrollment,
} from "../auth/mfa";
import { OtpField, type OtpFieldHandle } from "../components/OtpField";
import { useAsyncData } from "../hooks/useAsyncData";

function formatEnrollmentDate(value: string | undefined): string {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? ""
    : parsed.toLocaleDateString("pt-BR");
}

function MfaStatusLine({
  loading,
  enabled,
}: {
  loading: boolean;
  enabled: boolean;
}) {
  const label = loading
    ? "Verificando o estado da conta…"
    : enabled
      ? "Ativa nesta conta"
      : "Inativa — sua conta depende apenas da primeira etapa";

  return (
    <p className={`mfa-status is-${enabled ? "on" : "off"}`} role="status">
      <span aria-hidden="true" />
      {label}
    </p>
  );
}

function MfaEnrollmentForm({
  enrollment,
  code,
  error,
  busy,
  otpRef,
  onCodeChange,
  onConfirm,
  onCancel,
  onCopySecret,
}: {
  enrollment: TotpEnrollment;
  code: string;
  error: string | null;
  busy: boolean;
  otpRef: RefObject<OtpFieldHandle | null>;
  onCodeChange: (value: string) => void;
  onConfirm: (event: FormEvent) => void;
  onCancel: () => void;
  onCopySecret: () => void;
}) {
  return (
    <form className="mfa-enrollment" onSubmit={onConfirm}>
      <ol className="mfa-steps">
        <li>
          Abra o autenticador (Google Authenticator, 1Password, Aegis, Bitwarden)
          e leia o código abaixo.
        </li>
        <li>Digite os seis dígitos que o aplicativo mostrar.</li>
      </ol>

      <div className="mfa-enrollment-grid">
        <img
          className="mfa-qr"
          src={enrollment.qrCode}
          alt="QR code para cadastrar o autenticador"
        />
        <div className="mfa-secret">
          <span>Não consegue ler o QR? Use a chave:</span>
          <code>{enrollment.secret}</code>
          <Button type="button" variant="outline" size="sm" onClick={onCopySecret}>
            Copiar chave
          </Button>
        </div>
      </div>

      <OtpField
        ref={otpRef}
        id="mfaEnrollCode"
        value={code}
        error={error}
        disabled={busy}
        autoFocus
        onChange={onCodeChange}
      />

      <div className="mfa-actions">
        <Button type="submit" disabled={busy || code.length !== 6}>
          {busy ? "Confirmando…" : "Confirmar e ativar"}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function MfaFactorList({
  factors,
  busy,
  onRemove,
}: {
  factors: Factor[];
  busy: boolean;
  onRemove: (factorId: string) => void;
}) {
  return (
    <ul className="mfa-factor-list">
      {factors.map((factor) => (
        <li key={factor.id}>
          <div>
            <b>{factor.friendly_name ?? "Autenticador"}</b>
            <small>Ativado em {formatEnrollmentDate(factor.created_at)}</small>
          </div>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="outline" size="sm" />}>
              Remover
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Remover a verificação em duas etapas?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  A conta volta a depender apenas da senha ou do provedor social.
                  Você pode cadastrar outro autenticador depois.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Manter ativa</AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() => onRemove(factor.id)}
                >
                  Remover
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </li>
      ))}
    </ul>
  );
}

export function MfaSettingsCard() {
  const { refreshSecurityState } = useAuth();
  const load = useCallback(() => readMfaState(), []);
  const mfa = useAsyncData(load);

  const otpRef = useRef<OtpFieldHandle>(null);
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifiedFactors = mfa.data?.verifiedFactors ?? [];
  const isEnabled = verifiedFactors.length > 0;

  async function runGuarded(
    action: () => Promise<void>,
    fallbackMessage?: string,
  ) {
    if (busy) return;

    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(describeAuthError(cause, fallbackMessage));
    } finally {
      setBusy(false);
    }
  }

  function handleStart() {
    void runGuarded(async () => {
      setEnrollment(await startTotpEnrollment());
      setCode("");
    }, "Não foi possível iniciar o cadastro do autenticador.");
  }

  function handleCancel() {
    const pending = enrollment;
    setEnrollment(null);
    setCode("");
    setError(null);
    if (pending) void cancelTotpEnrollment(pending.factorId);
    mfa.reload();
  }

  function handleConfirm(event: FormEvent) {
    event.preventDefault();
    if (!enrollment || code.length !== 6) return;

    void runGuarded(async () => {
      try {
        await confirmTotpEnrollment(enrollment.factorId, code);
      } catch (cause) {
        setCode("");
        window.requestAnimationFrame(() => otpRef.current?.focus());
        throw cause;
      }

      await refreshSecurityState();
      setEnrollment(null);
      setCode("");
      mfa.reload();
      toast.success("Verificação em duas etapas ativada.");
    });
  }

  function handleRemove(factorId: string) {
    void runGuarded(async () => {
      await removeTotpFactor(factorId);
      await refreshSecurityState();
      mfa.reload();
      toast.success("Autenticador removido.");
    }, "Não foi possível remover o autenticador.");
  }

  function handleCopySecret() {
    if (!enrollment) return;
    navigator.clipboard.writeText(enrollment.secret).then(
      () => toast.success("Chave copiada."),
      () =>
        toast.error(
          "O navegador bloqueou a cópia. Selecione a chave manualmente.",
        ),
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Verificação em duas etapas</CardTitle>
        <CardDescription>
          Um código temporário do seu aplicativo autenticador passa a ser exigido
          em cada entrada. Enquanto estiver ativa, nenhuma sessão sem o segundo
          fator alcança suas campanhas.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mfa-panel">
          <MfaStatusLine loading={mfa.loading} enabled={isEnabled} />

          {mfa.error ? (
            <p className="field-error" role="alert">
              {mfa.error}
            </p>
          ) : null}

          {enrollment ? (
            <MfaEnrollmentForm
              enrollment={enrollment}
              code={code}
              error={error}
              busy={busy}
              otpRef={otpRef}
              onCodeChange={(next) => {
                setCode(next);
                if (error) setError(null);
              }}
              onConfirm={handleConfirm}
              onCancel={handleCancel}
              onCopySecret={handleCopySecret}
            />
          ) : (
            <>
              {error ? (
                <p className="field-error" role="alert">
                  {error}
                </p>
              ) : null}

              {isEnabled ? (
                <MfaFactorList
                  factors={verifiedFactors}
                  busy={busy}
                  onRemove={handleRemove}
                />
              ) : null}

              <Button
                type="button"
                disabled={busy || mfa.loading}
                onClick={handleStart}
              >
                {isEnabled
                  ? "Cadastrar outro autenticador"
                  : "Ativar verificação em duas etapas"}
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
