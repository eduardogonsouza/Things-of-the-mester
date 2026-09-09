import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/Button";
import { getCampaign } from "@/api/campaigns";
import { queryKeys } from "@/api/queryKeys";
import type { Tabletop } from "@/types/api";
import { Page } from "@/components/AppShell";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PromptDialog } from "@/pages/campaign/components/PromptDialog";
import { SearchBox } from "@/components/SearchBox";
import { LuPlus } from "react-icons/lu";
import {
  NewTabletopCard,
  TabletopCard,
  TabletopGrid,
} from "@/pages/campaign/components/TabletopCard";
import { CampaignFormDialog } from "@/components/CampaignFormDialog";
import {
  useCampaigns,
  useCreateTabletop,
  useArchiveTabletop,
  useRenameTabletop,
  useTabletops,
  useUpdateCampaign,
} from "@/hooks/campaignQueries";
import { MoveTabletopDialog } from "@/pages/campaign/components/MoveTabletopDialog";

export function CampaignPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const campaign = useQuery({
    queryKey: queryKeys.campaigns.detail(id),
    queryFn: () => getCampaign(id),
    enabled: id.length > 0,
  });
  const tabletops = useTabletops(id);
  const allCampaigns = useCampaigns();

  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Tabletop | null>(null);
  const [renamingCampaign, setRenamingCampaign] = useState(false);
  const [deleting, setDeleting] = useState<Tabletop | null>(null);
  const [moving, setMoving] = useState<Tabletop | null>(null);

  const createTabletop = useCreateTabletop(id);
  const renameTabletop = useRenameTabletop(id);
  const archiveTabletop = useArchiveTabletop(id);
  const updateCampaign = useUpdateCampaign();

  const items = useMemo(() => tabletops.data ?? [], [tabletops.data]);
  const normalized = query.trim().toLowerCase();
  const visible = normalized
    ? items.filter((item) => item.name.toLowerCase().includes(normalized))
    : items;

  return (
    <Page
      title={campaign.data?.name ?? "Campanha"}
      description={
        campaign.data?.description ??
        "Cada mesa tem as próprias cenas, mapas e tokens."
      }
      breadcrumbs={[
        { label: "Campanhas", to: "/campaigns" },
        { label: campaign.data?.name ?? "Campanha" },
      ]}
      actions={
        <>
          <Button variant="outline" onClick={() => setRenamingCampaign(true)}>
            Editar campanha
          </Button>
          <Button variant="tally" onClick={() => setCreating(true)}>
            <LuPlus size={14} />
            Criar mesa
          </Button>
        </>
      }
    >
      {items.length > 3 ? (
        <SearchBox
          value={query}
          onValueChange={setQuery}
          placeholder="Buscar mesa…"
          label="Buscar mesa"
          className="max-w-sm"
        />
      ) : null}

      {tabletops.isPending ? <ListSkeleton rows={3} /> : null}

      {tabletops.isError ? (
        <ErrorState
          message={
            tabletops.error instanceof Error ? tabletops.error.message : "Erro desconhecido."
          }
          onRetry={() => void tabletops.refetch()}
        />
      ) : null}

      {tabletops.isSuccess && items.length === 0 ? (
        <EmptyState
          title="Nenhuma mesa nesta campanha"
          description="Uma mesa guarda as cenas, os mapas e os tokens de uma sessão. Você pode ter quantas quiser dentro da mesma campanha."
          actions={
            <Button variant="tally" onClick={() => setCreating(true)}>
              <LuPlus size={14} />
              Criar a primeira mesa
            </Button>
          }
        />
      ) : null}

      {tabletops.isSuccess && items.length > 0 ? (
        <div className={tabletops.isFetching ? "opacity-60 transition-opacity" : undefined}>
          <h2 className="eyebrow mb-3 border-b border-line-soft pb-2.5 text-ink-400">
            Mesas desta campanha
          </h2>
          <TabletopGrid>
            {visible.map((tabletop) => (
              <TabletopCard
                key={tabletop.id}
                tabletop={tabletop}
                canMove={(allCampaigns.data?.length ?? 0) > 1}
                onRename={setRenaming}
                onOpenPrep={(table) => navigate(`/mesa/${table.id}/preparo`)}
                onMove={setMoving}
                onArchive={setDeleting}
              />
            ))}
            <NewTabletopCard onClick={() => setCreating(true)} />
          </TabletopGrid>

          {visible.length === 0 ? (
            <p className="mt-3 text-sm text-ink-500">
              Nenhuma mesa corresponde à busca.
            </p>
          ) : null}
        </div>
      ) : null}

      <PromptDialog
        open={creating}
        onOpenChange={setCreating}
        title="Nova mesa"
        label="Nome da mesa"
        confirmLabel="Criar"
        onConfirm={(name) => createTabletop.mutate(name)}
      />

      <PromptDialog
        open={renaming !== null}
        onOpenChange={(open) => setRenaming(open ? renaming : null)}
        title="Renomear mesa"
        label="Nome"
        initialValue={renaming?.name ?? ""}
        onConfirm={(name) => {
          if (renaming) renameTabletop.mutate({ id: renaming.id, name });
        }}
      />

      <CampaignFormDialog
        open={renamingCampaign}
        onOpenChange={setRenamingCampaign}
        mode="edit"
        initial={{
          name: campaign.data?.name ?? "",
          description: campaign.data?.description ?? null,
        }}
        onConfirm={(value) => updateCampaign.mutate({ id, ...value })}
      />

      <MoveTabletopDialog
        tabletop={moving}
        campaigns={allCampaigns.data ?? []}
        onOpenChange={(open) => setMoving(open ? moving : null)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => setDeleting(open ? deleting : null)}
        title={`Arquivar "${deleting?.name ?? ""}"?`}
        description="A mesa fica na lixeira com todo o conteúdo e pode ser restaurada."
        confirmLabel="Arquivar"
        onConfirm={() => {
          if (deleting) archiveTabletop.mutate(deleting.id);
        }}
      />
    </Page>
  );
}
