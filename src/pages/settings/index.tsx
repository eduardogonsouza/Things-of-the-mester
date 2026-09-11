import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/Button";
import { Input } from "@/components/Input";
import { Switch } from "@/components/Switch";
import { ApiError } from "@/api/client";
import { deleteAccount, getProfile, updateProfile } from "@/api/profile";
import { queryKeys } from "@/api/queryKeys";
import { useAuth } from "@/components/AuthProvider";
import { Avatar } from "@/components/Avatar";
import { Field } from "@/components/Field";
import { Fieldset } from "@/components/Fieldset";
import { Kbd } from "@/components/Kbd";
import { NativeSelect } from "@/components/NativeSelect";
import { SwitchRow } from "@/components/SwitchRow";
import { Page } from "@/components/AppShell";
import { ErrorState, ListSkeleton } from "@/components/states";
import { usePreferences, type Density } from "@/hooks/usePreferences";

const REAUTH_MESSAGE = "Por segurança, entre novamente antes de excluir a conta.";

function ProfileSection({ email }: { email: string | null }) {
  const client = useQueryClient();
  const profile = useQuery({ queryKey: queryKeys.profile.me, queryFn: getProfile });
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (profile.data) setDisplayName(profile.data.displayName ?? "");
  }, [profile.data]);

  const save = useMutation({
    mutationFn: (name: string) => updateProfile(name.length === 0 ? null : name),
    onSuccess: (updated) => {
      client.setQueryData(queryKeys.profile.me, updated);
      toast.success("Perfil atualizado.");
    },
    onError: (error) =>
      toast.error(error instanceof ApiError ? error.message : "Não foi possível salvar."),
  });

  const initial = (displayName.trim()[0] || email?.trim()[0] || "M").toUpperCase();

  if (profile.isPending) return <ListSkeleton rows={2} />;

  if (profile.isError) {
    return (
      <ErrorState
        message={
          profile.error instanceof Error ? profile.error.message : "Erro desconhecido."
        }
        onRetry={() => void profile.refetch()}
      />
    );
  }

  return (
    <Fieldset
      title="Perfil"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save.mutate(displayName.trim());
      }}
    >
      <div className="flex items-center gap-4">
        <Avatar initial={initial} size="lg" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-md font-semibold text-paper">
            {displayName.trim() || "Usuário sem nome"}
          </p>
          <p className="truncate text-sm text-ink-400">{email ?? "—"}</p>
        </div>
      </div>

      <Field label="Nome de exibição" htmlFor="display-name" className="max-w-sm">
        <Input
          id="display-name"
          value={displayName}
          maxLength={80}
          placeholder="Como você quer ser chamado"
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </Field>

      <div>
        <Button type="submit" variant="tally" disabled={save.isPending}>
          {save.isPending ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </Fieldset>
  );
}

function PreferencesSection() {
  const { preferences, update } = usePreferences();

  return (
    <Fieldset title="Preferências" note="Guardadas neste navegador.">
      <Field
        label="Densidade das listas"
        htmlFor="density"
        hint="Afeta o espaçamento das listas de mesas, criaturas e lixeira."
        className="max-w-3xs"
      >
        <NativeSelect
          id="density"
          value={preferences.density}
          onChange={(event) => update({ density: event.target.value as Density })}
        >
          <option value="compact">Compacta</option>
          <option value="default">Padrão</option>
          <option value="cozy">Espaçosa</option>
        </NativeSelect>
      </Field>

      <SwitchRow label="Menu lateral recolhido">
        <Switch
          checked={preferences.railCollapsed}
          onCheckedChange={(checked) => update({ railCollapsed: checked })}
        />
      </SwitchRow>
    </Fieldset>
  );
}

function ShortcutsSection() {
  const shortcuts: Array<[string, string]> = [
    ["G", "Ir para campanhas"],
    ["B", "Ir para a biblioteca"],
    ["U", "Enviar imagens (na biblioteca)"],
    ["⇧ A", "Selecionar tudo"],
    ["Esc", "Limpar seleção"],
    ["[", "Recolher o menu lateral"],
    [",", "Abrir configurações"],
  ];

  return (
    <Fieldset title="Atalhos de teclado">
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {shortcuts.map(([key, label]) => (
          <div key={key} className="flex items-center gap-3">
            <dt className="w-12 shrink-0">
              <Kbd>{key}</Kbd>
            </dt>
            <dd className="text-sm text-ink-300">{label}</dd>
          </div>
        ))}
      </dl>
    </Fieldset>
  );
}

function SecuritySection() {
  const navigate = useNavigate();
  const { email, hasPasswordIdentity, primaryProvider, signOut } = useAuth();
  const [confirmation, setConfirmation] = useState("");
  const [reauthRequired, setReauthRequired] = useState(false);

  const remove = useMutation({
    mutationFn: (confirmEmail: string) => deleteAccount(confirmEmail),
    onSuccess: async () => {
      await signOut();
      toast.success("Conta excluída.");
      navigate("/", { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "reauthentication_required") {
        setReauthRequired(true);
        toast.error(REAUTH_MESSAGE);
        return;
      }
      toast.error(
        error instanceof ApiError ? error.message : "Não foi possível excluir a conta.",
      );
    },
  });

  const matches =
    confirmation.trim().toLowerCase() === (email ?? "").trim().toLowerCase() &&
    confirmation.trim().length > 0;

  return (
    <>
      <Fieldset
        title="Acesso"
        note={
          hasPasswordIdentity
            ? "Trocar a senha encerra as sessões abertas nos outros dispositivos."
            : `Esta conta entra por ${primaryProvider ?? "provedor externo"}, então a senha é gerenciada lá.`
        }
      >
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
      </Fieldset>

      <Fieldset
        title="Excluir a conta"
        tone="danger"
        note="Todas as campanhas, mesas e itens da biblioteca são apagados para sempre. Não há como desfazer, e ainda não existe exportação dos seus dados."
      >
        {reauthRequired ? (
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void signOut().finally(() =>
                  navigate("/", { replace: true, state: { from: "/settings" } }),
                );
              }}
            >
              Sair e entrar novamente
            </Button>
          </div>
        ) : (
          <>
            <Field
              label={`Digite ${email ?? "seu e-mail"} para confirmar`}
              htmlFor="confirm-email"
              className="max-w-sm"
            >
              <Input
                id="confirm-email"
                value={confirmation}
                autoComplete="off"
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </Field>
            <div>
              <Button
                type="button"
                variant="destructive"
                disabled={!matches || remove.isPending}
                onClick={() => remove.mutate(confirmation.trim())}
              >
                {remove.isPending ? "Excluindo…" : "Excluir permanentemente"}
              </Button>
            </div>
          </>
        )}
      </Fieldset>
    </>
  );
}

export function SettingsPage() {
  const { email } = useAuth();

  return (
    <Page
      title="Configurações"
      description="Seu perfil, suas preferências e o acesso à conta."
    >
      <div className="flex max-w-3xl flex-col gap-4">
        <ProfileSection email={email} />
        <PreferencesSection />
        <ShortcutsSection />
        <SecuritySection />
      </div>
    </Page>
  );
}
