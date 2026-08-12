import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError } from "../api/client";
import { getCampaign } from "../api/campaigns";
import {
  createTabletop,
  deleteTabletop,
  listTabletops,
} from "../api/tabletops";
import { useAsyncData } from "../hooks/useAsyncData";
import { AppShell, StateMessage } from "./AppShell";
import { CreateInline, EntityGrid, formatUpdatedAt } from "./EntityGrid";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function CampaignPage() {
  const { id = "" } = useParams();

  const loadCampaign = useCallback(() => getCampaign(id), [id]);
  const loadTabletops = useCallback(() => listTabletops(id), [id]);

  const campaign = useAsyncData(loadCampaign, [id]);
  const tabletops = useAsyncData(loadTabletops, [id]);

  const items = tabletops.data ?? [];

  return (
    <AppShell
      title={campaign.data?.name ?? "Campanha"}
      description={
        campaign.data?.description ?? "Mesas desta campanha. Cada mesa guarda as proprias cenas."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" render={<Link to="/dashboard" />}>
            Voltar
          </Button>
          <CreateInline
            label="Criar mesa"
            placeholder="Nome da mesa"
            onCreate={async (name) => {
              try {
                await createTabletop(id, { name });
                tabletops.reload();
                toast.success("Mesa criada.");
              } catch (cause) {
                toast.error(describe(cause, "Nao foi possivel criar a mesa."));
              }
            }}
          />
        </div>
      }
    >
      <StateMessage
        loading={tabletops.loading}
        error={tabletops.error ?? campaign.error}
        empty={!tabletops.loading && !tabletops.error && items.length === 0}
        emptyMessage="Nenhuma mesa nesta campanha ainda."
      />

      {items.length > 0 ? (
        <EntityGrid
          items={items.map((tabletop) => ({
            id: tabletop.id,
            name: tabletop.name,
            subtitle:
              tabletop.snapshotUpdatedAt === null
                ? "Ainda sem conteudo sincronizado"
                : null,
            meta: formatUpdatedAt(tabletop.updatedAt),
          }))}
          linkTo={(tabletopId) => `/tabletop/${tabletopId}`}
          openLabel="Abrir mesa"
          deleteTitle="Excluir a mesa"
          deleteDescription="Todas as cenas, tokens e objetos desta mesa serao perdidos."
          extraActions={(item) => (
            <Button
              size="sm"
              variant="outline"
              render={
                <Link to={`/tabletop/${item.id}/players`} target="_blank" />
              }
            >
              Jogadores
            </Button>
          )}
          onDelete={(tabletopId) => {
            void deleteTabletop(tabletopId)
              .then(() => {
                tabletops.reload();
                toast.success("Mesa excluida.");
              })
              .catch((cause: unknown) => {
                toast.error(describe(cause, "Nao foi possivel excluir a mesa."));
              });
          }}
        />
      ) : null}
    </AppShell>
  );
}
