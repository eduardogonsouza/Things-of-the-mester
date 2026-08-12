import { useCallback } from "react";
import { toast } from "sonner";
import { createCampaign, deleteCampaign, listCampaigns } from "../api/campaigns";
import { ApiError } from "../api/client";
import { useAsyncData } from "../hooks/useAsyncData";
import { AppShell, StateMessage } from "./AppShell";
import { CreateInline, EntityGrid, formatUpdatedAt } from "./EntityGrid";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function DashboardPage() {
  const load = useCallback(() => listCampaigns(), []);
  const { data, loading, error, reload } = useAsyncData(load);

  const campaigns = data ?? [];

  return (
    <AppShell
      title="Campanhas"
      description="Cada campanha reune as mesas de uma historia."
      actions={
        <CreateInline
          label="Criar campanha"
          placeholder="Nome da campanha"
          onCreate={async (name) => {
            try {
              await createCampaign({ name });
              reload();
              toast.success("Campanha criada.");
            } catch (cause) {
              toast.error(describe(cause, "Nao foi possivel criar a campanha."));
            }
          }}
        />
      }
    >
      <StateMessage
        loading={loading}
        error={error}
        empty={!loading && !error && campaigns.length === 0}
        emptyMessage="Nenhuma campanha ainda. Crie a primeira acima."
      />

      {campaigns.length > 0 ? (
        <EntityGrid
          items={campaigns.map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
            subtitle: campaign.description,
            meta: formatUpdatedAt(campaign.updatedAt),
          }))}
          linkTo={(id) => `/campaigns/${id}`}
          openLabel="Abrir mesas"
          deleteTitle="Excluir a campanha"
          deleteDescription="As mesas dentro dela tambem serao excluidas. A biblioteca da conta nao e afetada."
          onDelete={(id) => {
            void deleteCampaign(id)
              .then(() => {
                reload();
                toast.success("Campanha excluida.");
              })
              .catch((cause: unknown) => {
                toast.error(
                  describe(cause, "Nao foi possivel excluir a campanha."),
                );
              });
          }}
        />
      ) : null}
    </AppShell>
  );
}
