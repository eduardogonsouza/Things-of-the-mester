import { useRef, useState, type FormEvent } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { verifyTotp } from "../api/auth";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { OtpField, type OtpFieldHandle } from "../components/OtpField";

/**
 * Exige o codigo do autenticador antes de uma acao irreversivel.
 *
 * Uma sessao AAL2 aberta ha horas prova que alguem entrou naquele dia, nao
 * que quem esta no teclado agora e o dono da conta. Para o que nao tem volta,
 * a posse do autenticador e conferida no momento da acao.
 *
 * A confirmacao reusa `POST /auth/verify-totp`: ele valida o codigo contra o
 * Supabase e falha com erro generico se estiver errado. O efeito colateral e
 * abrir uma sessao nova, que e exatamente o que a exclusao de conta ja faz
 * pelo backend.
 */
export function ReauthDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirmed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirmed: () => void | Promise<void>;
}) {
  const { email } = useAuth();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const otpRef = useRef<OtpFieldHandle>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy || !email) return;

    setBusy(true);
    try {
      await verifyTotp(email, code);
      setCode("");
      onOpenChange(false);
      await onConfirmed();
    } catch (error) {
      setCode("");
      setCodeError(
        error instanceof ApiError
          ? error.message
          : "Não foi possível confirmar o código.",
      );
      window.requestAnimationFrame(() => otpRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setCode("");
          setCodeError(null);
        }
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <OtpField
            ref={otpRef}
            id="reauthCode"
            autoFocus
            value={code}
            error={codeError}
            disabled={busy}
            onChange={(next) => {
              setCode(next);
              if (codeError) setCodeError(null);
            }}
          />

          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancelar</AlertDialogCancel>
            <Button
              type="submit"
              variant="destructive"
              disabled={busy || code.length !== 6}
            >
              {busy ? "Confirmando..." : confirmLabel}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
