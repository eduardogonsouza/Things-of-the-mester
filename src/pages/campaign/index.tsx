import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { getCampaign } from "@/api/campaigns";
import { queryKeys } from "@/api/queryKeys";
import { Page } from "@/components/AppShell";
import { CampaignFormDialog } from "@/components/CampaignFormDialog";
import { ErrorState, ListSkeleton } from "@/components/states";
import { useCampaignTabletop, useUpdateCampaign } from "@/hooks/campaignQueries";
import { useCampaignMembership } from "@/hooks/useCampaignRole";
import { DiceDialog } from "@/pages/campaign/components/DiceDialog";
import {
  LauncherGrid,
  type LauncherTileSpec,
} from "@/pages/campaign/components/LauncherGrid";
import {
  LuDices,
  LuLibrary,
  LuMap,
  LuScrollText,
  LuSettings,
  LuSkull,
  LuUsers,
} from "react-icons/lu";

export function CampaignPage() {
  const { id = "" } = useParams();
  const campaign = useQuery({
    queryKey: queryKeys.campaigns.detail(id),
    queryFn: () => getCampaign(id),
    enabled: id.length > 0,
  });
  const tabletop = useCampaignTabletop(id);
  const membership = useCampaignMembership(id);
  const updateCampaign = useUpdateCampaign();

  const [editing, setEditing] = useState(false);
  const [rolling, setRolling] = useState(false);

  const tabletopId = tabletop.data?.id ?? campaign.data?.tabletopId ?? null;
  const projecting = Boolean(tabletop.data?.snapshotUpdatedAt);

  const masterTiles: LauncherTileSpec[] = [
    {
      id: "tabletop",
      label: "Tabletop",
      icon: LuMap,
      to: tabletopId ? `/tabletop/${tabletopId}` : undefined,
      disabled: !tabletopId,
      live: projecting,
    },
    { id: "settings", label: "Configurações", icon: LuSettings, onClick: () => setEditing(true) },
    { id: "dice", label: "Rolar Dados", icon: LuDices, onClick: () => setRolling(true) },
    { id: "characters", label: "Fichas", icon: LuScrollText, to: `/campaigns/${id}/fichas` },
    { id: "bestiary", label: "Bestiário", icon: LuSkull, to: "/library/tokens" },
    { id: "library", label: "Biblioteca", icon: LuLibrary, to: "/library/objects" },
    { id: "players", label: "Jogadores", icon: LuUsers, to: `/campaigns/${id}/jogadores` },
  ];

  const playerTiles: LauncherTileSpec[] = [
    {
      id: "tabletop",
      label: "Tabletop",
      icon: LuMap,
      to: tabletopId ? `/tabletop/${tabletopId}/players` : undefined,
      disabled: !tabletopId,
      live: projecting,
    },
    { id: "dice", label: "Rolar Dados", icon: LuDices, onClick: () => setRolling(true) },
    { id: "characters", label: "Minha ficha", icon: LuScrollText, to: `/campaigns/${id}/fichas` },
    { id: "players", label: "Jogadores", icon: LuUsers, to: `/campaigns/${id}/jogadores` },
  ];

  return (
    <Page
      title={campaign.data?.name ?? "Campanha"}
      description={campaign.data?.description ?? undefined}
      breadcrumbs={[
        { label: "Campanhas", to: "/campaigns" },
        { label: campaign.data?.name ?? "Campanha" },
      ]}
    >
      {campaign.isPending || membership.pending ? <ListSkeleton rows={2} /> : null}

      {campaign.isError ? (
        <ErrorState
          message={
            campaign.error instanceof Error
              ? campaign.error.message
              : "Esta campanha não existe mais."
          }
          onRetry={() => void campaign.refetch()}
        />
      ) : null}

      {campaign.isSuccess && !membership.pending ? (
        <LauncherGrid
          tiles={membership.role === "player" ? playerTiles : masterTiles}
        />
      ) : null}

      <CampaignFormDialog
        open={editing}
        onOpenChange={setEditing}
        mode="edit"
        initial={{
          name: campaign.data?.name ?? "",
          description: campaign.data?.description ?? null,
        }}
        onConfirm={(value) => updateCampaign.mutate({ id, ...value })}
      />

      <DiceDialog open={rolling} onOpenChange={setRolling} />
    </Page>
  );
}
