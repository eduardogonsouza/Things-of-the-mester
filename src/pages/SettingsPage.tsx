import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
      await deleteAccount(deleteConfirmation.trim());
      await signOut();
      toast.success("Conta excluida.");
      void navigate("/", { replace: true });
    } catch (cause) {
      setDeleteError(describe(cause, "Não foi possível excluir a conta."));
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
                      value={deleteConfirmation}
                      disabled={deleting}
                      aria-invalid={deleteError ? true : undefined}
                      onChange={(event) => {
                        setDeleteConfirmation(event.target.value);
                        if (deleteError) setDeleteError(null);
                      }}
                    />
                    {deleteError ? (
                      <p className="field-error" role="alert">
                        {deleteError}
                      </p>
                    ) : null}
                  </div>

                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <Button
                      variant="destructive"
                      disabled={
                        deleting ||
                        deleteConfirmation.trim().toLowerCase() !==
                          (email ?? "").toLowerCase()
                      }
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
