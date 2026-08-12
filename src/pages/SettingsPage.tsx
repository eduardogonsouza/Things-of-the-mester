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
import { AppShell, StateMessage } from "./AppShell";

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
      toast.error(describe(cause, "Nao foi possivel salvar o perfil."));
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
      toast.error(describe(cause, "Nao foi possivel excluir a conta."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell
      title="Configuracoes"
      description="Dados da conta e gerenciamento do acesso."
    >
      <StateMessage loading={profile.loading} error={profile.error} />

      {profile.data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Perfil</CardTitle>
              <CardDescription>
                O e-mail identifica a conta e nao pode ser alterado.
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
                    placeholder="Como voce quer ser chamado"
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
                Remove campanhas, mesas, biblioteca e imagens. Nao ha como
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
                      Confirme com o codigo do autenticador. Ele e exigido
                      agora, e nao apenas no login, por ser uma acao
                      irreversivel.
                    </AlertDialogDescription>
                  </AlertDialogHeader>

                  <div className="space-y-2">
                    <Label htmlFor="deleteCode">Codigo do autenticador</Label>
                    <Input
                      id="deleteCode"
                      inputMode="numeric"
                      maxLength={6}
                      value={deleteCode}
                      onChange={(event) => setDeleteCode(event.target.value)}
                      placeholder="000000"
                    />
                  </div>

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
    </AppShell>
  );
}
