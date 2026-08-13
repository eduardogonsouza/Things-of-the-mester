import { useCallback, useState } from "react";
import { toast } from "sonner";
import { deleteCampaign, listCampaigns } from "../api/campaigns";
import { ApiError } from "../api/client";
import { listTabletops } from "../api/tabletops";
import { useAsyncData } from "../hooks/useAsyncData";
import { PageShell, StateMessage } from "./AppShell";
import { EntityGrid, formatUpdatedAt, formatUpdatedAtTitle } from "./EntityGrid";
import { CreateCampaignDialog } from "./CreateCampaignDialog";
import { ReauthDialog } from "./ReauthDialog";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function DashboardPage() {
  const load = useCallback(() => listCampaigns(), []);
  const { data, loading, error, reload } = useAsyncData(load);

  /** Campanha aguardando confirmacao por codigo do autenticador. */
  const [pendingDeletion, setPendingDeletion] = useState<{
    id: string;
    name: string;
    tabletopCount: number;
  } | null>(null);

  const campaigns = data ?? [];

  async function removeCampaign(id: string) {
    try {
      await deleteCampaign(id);
      reload();
      toast.success("Campanha excluida.");
    } catch (cause) {
      toast.error(describe(cause, "Não foi possível excluir a campanha."));
    }
  }

  /**
   * Excluir uma campanha vazia e um clique sem consequencia. Excluir uma que
   * carrega mesas apaga trabalho junto, por cascata, entao esse caso pede a
   * prova de posse do autenticador antes de seguir.
   */
  async function handleDelete(id: string, name: string) {
    let tabletopCount = 0;
    try {
      tabletopCount = (await listTabletops(id)).length;
    } catch {
      // Sem saber quantas mesas existem, trata como se houvesse: e o lado
      // seguro do erro.
      tabletopCount = 1;
    }

    if (tabletopCount === 0) {
      await removeCampaign(id);
      return;
    }

    setPendingDeletion({ id, name, tabletopCount });
  }

  return (
    <PageShell
      title="Campanhas"
      description="Cada campanha reúne as mesas de uma história."
      actions={<CreateCampaignDialog onCreated={reload} />}
    >
      <StateMessage
        loading={loading}
        error={error}
        onRetry={reload}
        empty={!loading && !error && campaigns.length === 0}
        emptyMessage="Nenhuma campanha ainda. Use “Nova campanha” para começar."
      />

      {campaigns.length > 0 ? (
        <EntityGrid
          items={campaigns.map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
            subtitle: campaign.description,
            meta: formatUpdatedAt(campaign.updatedAt),
            metaTitle: formatUpdatedAtTitle(campaign.updatedAt),
          }))}
          linkTo={(id) => `/campaigns/${id}`}
          openLabel="Abrir mesas"
          deleteTitle="Excluir a campanha"
          deleteDescription="As mesas dentro dela também serão excluídas. A biblioteca da conta não é afetada."
          onDelete={(id) => {
            const campaign = campaigns.find((entry) => entry.id === id);
            void handleDelete(id, campaign?.name ?? "");
          }}
        />
      ) : null}

      <ReauthDialog
        open={pendingDeletion !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeletion(null);
        }}
        title={`Excluir "${pendingDeletion?.name ?? ""}"?`}
        description={`Esta campanha tem ${pendingDeletion?.tabletopCount ?? 0} mesa(s), que serão excluídas junto. Confirme com o código do autenticador.`}
        confirmLabel="Excluir campanha"
        onConfirmed={async () => {
          const target = pendingDeletion;
          setPendingDeletion(null);
          if (target) await removeCampaign(target.id);
        }}
      />
    </PageShell>
  );
}
