import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import { ApiError } from "../api/client";
import { getCampaign } from "../api/campaigns";
import {
  createTabletop,
  deleteTabletop,
  listTabletops,
} from "../api/tabletops";
import { useAsyncData } from "../hooks/useAsyncData";
import { PageShell, StateMessage } from "./AppShell";
import { CreateInline, EntityGrid, formatUpdatedAt, formatUpdatedAtTitle } from "./components/EntityGrid";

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
    <PageShell
      title={campaign.data?.name ?? "Campanha"}
      breadcrumbs={[
        { label: "Campanhas", to: "/dashboard" },
        { label: campaign.data?.name ?? "Campanha" },
      ]}
      description={
        campaign.data?.description ?? "Mesas desta campanha. Cada mesa guarda as próprias cenas."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/dashboard" className={buttonVariants({ variant: "ghost" })}>
            Voltar
          </Link>
          <CreateInline
            label="Criar mesa"
            placeholder="Nome da mesa"
            onCreate={async (name) => {
              try {
                await createTabletop(id, { name });
                tabletops.reload();
                toast.success("Mesa criada.");
              } catch (cause) {
                toast.error(describe(cause, "Não foi possível criar a mesa."));
              }
            }}
          />
        </div>
      }
    >
      <StateMessage
        loading={tabletops.loading}
        error={tabletops.error ?? campaign.error}
        onRetry={() => {
          campaign.reload();
          tabletops.reload();
        }}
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
                ? "Ainda sem conteúdo sincronizado"
                : null,
            meta: formatUpdatedAt(tabletop.updatedAt),
            metaTitle: formatUpdatedAtTitle(tabletop.updatedAt),
          }))}
          linkTo={(tabletopId) => `/tabletop/${tabletopId}`}
          openLabel="Abrir mesa"
          deleteTitle="Excluir a mesa"
          deleteDescription="Todas as cenas, tokens e objetos desta mesa serão perdidos."
          extraActions={(item) => (
            <Link
              to={`/tabletop/${item.id}/players`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ size: "sm", variant: "outline" })}
              title="Use em um segundo monitor ou projetor; esta tela funciona neste navegador."
            >
              Abrir tela dos jogadores (2ª tela)
            </Link>
          )}
          onDelete={(tabletopId) => {
            void deleteTabletop(tabletopId)
              .then(() => {
                tabletops.reload();
                toast.success("Mesa excluida.");
              })
              .catch((cause: unknown) => {
                toast.error(describe(cause, "Não foi possível excluir a mesa."));
              });
          }}
        />
      ) : null}
    </PageShell>
  );
}
