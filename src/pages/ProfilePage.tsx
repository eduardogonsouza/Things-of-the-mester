import { useCallback, useEffect, useState, type FormEvent } from "react";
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
import { ApiError } from "../api/client";
import { getProfile, updateProfile } from "../api/profile";
import { useAuth } from "../auth/AuthProvider";
import { UserIcon } from "../components/Icons";
import { useAsyncData } from "../hooks/useAsyncData";
import { PageShell, StateMessage } from "./AppShell";

function describe(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Não foi possível salvar o perfil.";
}

export function ProfilePage() {
  const { email } = useAuth();
  const load = useCallback(() => getProfile(), []);
  const profile = useAsyncData(load);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const initial = (displayName.trim()[0] || email?.trim()[0] || "M").toUpperCase();

  useEffect(() => {
    if (profile.data) setDisplayName(profile.data.displayName ?? "");
  }, [profile.data]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    try {
      const trimmed = displayName.trim();
      await updateProfile(trimmed || null);
      profile.reload();
      toast.success("Perfil atualizado.");
    } catch (cause) {
      toast.error(describe(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell
      title="Perfil"
      description="Sua identidade no Mester Tabletop."
      breadcrumbs={[{ label: "Campanhas", to: "/dashboard" }, { label: "Perfil" }]}
    >
      <StateMessage loading={profile.loading} error={profile.error} onRetry={profile.reload} />

      {profile.data ? (
        <div className="profile-layout">
          <Card className="profile-summary-card">
            <CardContent>
              <span className="profile-avatar" aria-hidden="true">{initial}</span>
              <div>
                <h2>{displayName.trim() || "Mestre sem nome"}</h2>
                <p>{email}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <span className="profile-card-icon" aria-hidden="true"><UserIcon size={20} /></span>
              <CardTitle>Informações pessoais</CardTitle>
              <CardDescription>
                O nome aparece na sua conta. O e-mail identifica o acesso e não pode ser alterado.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="profile-form" onSubmit={handleSubmit}>
                <div>
                  <Label htmlFor="profile-display-name">Nome de exibição</Label>
                  <Input
                    id="profile-display-name"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="Como você quer ser chamado"
                    maxLength={80}
                  />
                  <small>{displayName.length}/80 caracteres</small>
                </div>
                <div>
                  <Label htmlFor="profile-email">E-mail</Label>
                  <Input id="profile-email" value={email ?? ""} disabled />
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? "Salvando…" : "Salvar perfil"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </PageShell>
  );
}
