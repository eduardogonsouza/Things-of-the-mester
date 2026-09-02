import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "../../api/client";
import { deleteAccount } from "../../api/profile";
import { useAuth } from "../../auth/AuthProvider";

const REAUTHENTICATION_MESSAGE =
  "Por segurança, esta ação exige uma entrada recente. Saia e entre novamente para continuar.";

function needsReauthentication(error: unknown): boolean {
  return (
    error instanceof ApiError && error.code === "reauthentication_required"
  );
}

export function DeleteAccountCard() {
  const navigate = useNavigate();
  const { email, signOut } = useAuth();

  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reauthRequired, setReauthRequired] = useState(false);

  const confirmationMatches =
    confirmation.trim().toLowerCase() === (email ?? "").toLowerCase();

  function leaveToLogin() {
    void signOut().finally(() =>
      navigate("/", { replace: true, state: { from: "/settings" } }),
    );
  }

  async function handleDelete() {
    if (deleting) return;

    setDeleting(true);
    try {
      await deleteAccount(confirmation.trim());
      await signOut();
      toast.success("Conta excluída.");
      void navigate("/", { replace: true });
    } catch (cause) {
      const requiresReauth = needsReauthentication(cause);
      setReauthRequired(requiresReauth);
      setError(
        requiresReauth
          ? REAUTHENTICATION_MESSAGE
          : cause instanceof ApiError
            ? cause.message
            : "Não foi possível excluir a conta.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle>Excluir a conta</CardTitle>
        <CardDescription>
          Remove campanhas, mesas, biblioteca e imagens. Não há como desfazer.
          Exporte o que quiser guardar antes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive" />}>
            Excluir minha conta
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir a conta?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="space-y-2">
              <Label htmlFor="deleteConfirmation">
                Digite <strong>{email}</strong> para confirmar
              </Label>
              <Input
                id="deleteConfirmation"
                autoComplete="off"
                value={confirmation}
                disabled={deleting}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "deleteAccountError" : undefined}
                onChange={(event) => {
                  setConfirmation(event.target.value);
                  if (error) {
                    setError(null);
                    setReauthRequired(false);
                  }
                }}
              />
              {error ? (
                <p id="deleteAccountError" className="field-error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              {reauthRequired ? (
                <Button variant="destructive" onClick={leaveToLogin}>
                  Sair e entrar novamente
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  disabled={deleting || !confirmationMatches}
                  onClick={() => void handleDelete()}
                >
                  {deleting ? "Excluindo…" : "Excluir definitivamente"}
                </Button>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
