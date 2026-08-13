import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
import { ApiError } from "../api/client";
import { deleteAccount, getProfile, updateProfile } from "../api/profile";
import { useAuth } from "../auth/AuthProvider";
import { useAsyncData } from "../hooks/useAsyncData";
import { OtpField, type OtpFieldHandle } from "../components/OtpField";
import { PageShell, StateMessage } from "./AppShell";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function SettingsPage() {
  const navigate = useNavigate();
  const { email, signOut } = useAuth();

  const load = useCallback(() => getProfile(), []);
  const profile = useAsyncData(load);

  const [displayName, setDisplayName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [deleteCode, setDeleteCode] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteCodeError, setDeleteCodeError] = useState<string | null>(null);
  const deleteOtpRef = useRef<OtpFieldHandle>(null);

  useEffect(() => {
    if (profile.data) {
      setDisplayName(profile.data.displayName ?? "");
    }
  }, [profile.data]);

  async function handleSaveName(event: FormEvent) {
    event.preventDefault();
    if (savingName) return;

    setSavingName(true);
    try {
      const trimmed = displayName.trim();
      await updateProfile(trimmed.length === 0 ? null : trimmed);
      profile.reload();
      toast.success("Perfil atualizado.");
    } catch (cause) {
      toast.error(describe(cause, "Não foi possível salvar o perfil."));
    } finally {
      setSavingName(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;

    setDeleting(true);
    try {
      await deleteAccount(deleteCode);
      await signOut();
      toast.success("Conta excluida.");
      void navigate("/", { replace: true });
    } catch (cause) {
      setDeleteCode("");
      setDeleteCodeError(describe(cause, "Não foi possível confirmar o código."));
      window.requestAnimationFrame(() => deleteOtpRef.current?.focus());
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageShell
      title="Configurações"
      description="Dados da conta e gerenciamento do acesso."
    >
      <StateMessage loading={profile.loading} error={profile.error} onRetry={profile.reload} />

      {profile.data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Perfil</CardTitle>
              <CardDescription>
                O e-mail identifica a conta e não pode ser alterado.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleSaveName}>
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input id="email" value={email ?? ""} disabled />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="displayName">Nome de exibicao</Label>
                  <Input
                    id="displayName"
                    maxLength={80}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="Como você quer ser chamado"
                  />
                </div>

                <Button type="submit" disabled={savingName}>
                  {savingName ? "Salvando..." : "Salvar"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-destructive/40">
            <CardHeader>
              <CardTitle>Excluir a conta</CardTitle>
              <CardDescription>
                Remove campanhas, mesas, biblioteca e imagens. Não há como
                desfazer. Exporte o que quiser guardar antes.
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
                      Confirme com o código do autenticador. Ele é exigido
                      agora, e não apenas no login, por ser uma ação
                      irreversível.
                    </AlertDialogDescription>
                  </AlertDialogHeader>

                  <OtpField
                    ref={deleteOtpRef}
                    id="deleteCode"
                    value={deleteCode}
                    error={deleteCodeError}
                    disabled={deleting}
                    onChange={(next) => {
                      setDeleteCode(next);
                      if (deleteCodeError) setDeleteCodeError(null);
                    }}
                  />

                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <Button
                      variant="destructive"
                      disabled={deleting || deleteCode.length !== 6}
                      onClick={() => void handleDelete()}
                    >
                      {deleting ? "Excluindo..." : "Excluir definitivamente"}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </PageShell>
  );
}
