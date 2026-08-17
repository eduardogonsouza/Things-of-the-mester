import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { getProfile, updateProfile } from "../api/profile";
import { useAuth } from "../auth/AuthProvider";
import { useAsyncData } from "../hooks/useAsyncData";
import { PageShell, StateMessage } from "./AppShell";
import { DeleteAccountCard } from "./DeleteAccountCard";
import { MfaSettingsCard } from "./MfaSettingsCard";

function ProfileCard({ email }: { email: string | null }) {
  const load = useCallback(() => getProfile(), []);
  const profile = useAsyncData(load);

  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile.data) setDisplayName(profile.data.displayName ?? "");
  }, [profile.data]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    try {
      const trimmed = displayName.trim();
      await updateProfile(trimmed.length === 0 ? null : trimmed);
      profile.reload();
      toast.success("Perfil atualizado.");
    } catch (cause) {
      toast.error(
        cause instanceof ApiError
          ? cause.message
          : "Não foi possível salvar o perfil.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Perfil</CardTitle>
        <CardDescription>
          O e-mail identifica a conta e não pode ser alterado.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <StateMessage
          loading={profile.loading}
          error={profile.error}
          onRetry={profile.reload}
        />

        {profile.data ? (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" value={email ?? ""} disabled />
            </div>

            <div className="space-y-2">
              <Label htmlFor="displayName">Nome de exibição</Label>
              <Input
                id="displayName"
                maxLength={80}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Como você quer ser chamado"
              />
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? "Salvando…" : "Salvar"}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PasswordAndSessionsCard() {
  const navigate = useNavigate();
  const { hasPasswordIdentity, primaryProvider, signOut } = useAuth();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Senha e sessões</CardTitle>
        <CardDescription>
          {hasPasswordIdentity
            ? "Trocar a senha encerra as sessões abertas nos outros dispositivos."
            : `Esta conta entra por ${primaryProvider ?? "provedor externo"}, então a senha é gerenciada lá.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {hasPasswordIdentity ? (
            <Link
              to="/auth/update-password"
              state={{ from: "/settings" }}
              className={buttonVariants({ variant: "outline" })}
            >
              Alterar senha
            </Link>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              void signOut().finally(() => navigate("/", { replace: true }));
            }}
          >
            Sair desta conta
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  const { email } = useAuth();

  return (
    <PageShell
      title="Configurações"
      description="Dados da conta, segurança do acesso e encerramento."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileCard email={email} />
        <MfaSettingsCard />
        <PasswordAndSessionsCard />
        <DeleteAccountCard />
      </div>
    </PageShell>
  );
}
