import { useMemo, useState } from "react";
import { Button } from "@/components/Button";
import type { Campaign } from "@/types/api";
import { Page } from "@/components/AppShell";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SearchBox } from "@/components/SearchBox";
import { LuPlus } from "react-icons/lu";
import {
  CampaignCard,
  CampaignGrid,
  NewCampaignCard,
} from "@/pages/campaigns/components/CampaignCard";
import { CampaignFormDialog } from "@/components/CampaignFormDialog";
import { useArchiveCampaign, useCampaigns, useCreateCampaign, useUpdateCampaign } from "@/hooks/campaignQueries";

export function CampaignsPage() {
  const campaigns = useCampaigns();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [archiving, setArchiving] = useState<Campaign | null>(null);

  const list = useMemo(() => campaigns.data ?? [], [campaigns.data]);

  const createCampaign = useCreateCampaign();
  const updateCampaign = useUpdateCampaign();
  const archiveCampaign = useArchiveCampaign();

  const normalized = query.trim().toLowerCase();
  const filtered = normalized
    ? list.filter(
        (campaign) =>
          campaign.name.toLowerCase().includes(normalized) ||
          (campaign.description ?? "").toLowerCase().includes(normalized),
      )
    : list;

  return (
    <Page
      title="Campanhas"
      description="Uma campanha é uma história, com uma mesa e o elenco dela."
      actions={
        <Button variant="tally" onClick={() => setCreating(true)}>
          <LuPlus size={14} />
          Nova campanha
        </Button>
      }
    >
      {list.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox
            value={query}
            onValueChange={setQuery}
            placeholder="Buscar campanha…"
            label="Buscar campanha"
            className="max-w-sm"
          />
          <span className="numeral shrink-0 text-micro text-ink-500">
            {normalized
              ? `${filtered.length} de ${list.length}`
              : `${list.length} ${list.length === 1 ? "campanha" : "campanhas"}`}
          </span>
        </div>
      ) : null}

      {campaigns.isPending ? <ListSkeleton rows={3} /> : null}

      {campaigns.isError ? (
        <ErrorState
          message={
            campaigns.error instanceof Error
              ? campaigns.error.message
              : "Erro desconhecido."
          }
          onRetry={() => void campaigns.refetch()}
        />
      ) : null}

      {campaigns.isSuccess && list.length === 0 ? (
        <EmptyState
          title="Sua primeira campanha começa aqui"
          description="Uma campanha guarda a mesa de uma história, com as cenas, os mapas e os tokens dela. A mesa é criada junto com a campanha."
          actions={
            <Button variant="tally" onClick={() => setCreating(true)}>
              <LuPlus size={14} />
              Criar campanha
            </Button>
          }
          hint="Ou abra uma mesa local sem cadastro pelo menu lateral"
        />
      ) : null}

      {campaigns.isSuccess && list.length > 0 ? (
        <div className={campaigns.isFetching ? "opacity-60 transition-opacity" : undefined}>
          <CampaignGrid>
            {filtered.map((campaign) => (
              <CampaignCard
                key={campaign.id}
                campaign={campaign}
                onEdit={setEditing}
                onArchive={setArchiving}
              />
            ))}
            {normalized ? null : <NewCampaignCard onClick={() => setCreating(true)} />}
          </CampaignGrid>

          {filtered.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">
              Nenhuma campanha corresponde a “{query}”.
            </p>
          ) : null}
        </div>
      ) : null}

      <CampaignFormDialog
        open={creating}
        onOpenChange={setCreating}
        mode="create"
        onConfirm={(value) => createCampaign.mutate(value)}
      />

      <CampaignFormDialog
        open={editing !== null}
        onOpenChange={(open) => setEditing(open ? editing : null)}
        mode="edit"
        initial={
          editing ? { name: editing.name, description: editing.description } : undefined
        }
        onConfirm={(value) => {
          if (editing) updateCampaign.mutate({ id: editing.id, ...value });
        }}
      />

      <ConfirmDialog
        open={archiving !== null}
        onOpenChange={(open) => setArchiving(open ? archiving : null)}
        title={`Arquivar "${archiving?.name ?? ""}"?`}
        confirmLabel="Arquivar"
        description="A campanha e a mesa dela vão para a lixeira e podem ser restauradas."
        onConfirm={() => {
          if (archiving) archiveCampaign.mutate(archiving.id);
        }}
      />
    </Page>
  );
}
