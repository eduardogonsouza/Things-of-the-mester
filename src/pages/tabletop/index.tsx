import { useCallback, useMemo, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { EditorApp, type BestiaryPanelContext } from "@/pages/tabletop/components/EditorApp";
import { CreatureDossier } from "@/pages/tabletop/components/CreatureDossier";
import { useAccountLibrary } from "@/hooks/useAccountLibrary";
import { PlayerScreen } from "@/pages/player";
import { getTabletop } from "@/api/tabletops";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  createRemoteTabletopStore,
  localTabletopStore,
  memberTabletopStore,
  type TabletopStore,
} from "@/stores/tabletopStore";
import { useCampaignMembership } from "@/hooks/useCampaignRole";
import { ErrorState, PageShell } from "@/components/PageShell";
import { ListSkeleton } from "@/components/states";
import { GuestUploadButton } from "@/pages/tabletop/components/GuestUploadButton";
import { SyncIndicator } from "@/pages/tabletop/components/SyncIndicator";
import { TabletopExitButton } from "@/pages/tabletop/components/TabletopExitButton";

function TabletopSurface({
  store,
  forcePlayerView = false,
  topbarNavigation,
  topbarStatus,
  remoteTabletopId,
  withBestiary = false,
  waitingHint,
  playerExit,
}: {
  store: TabletopStore;
  forcePlayerView?: boolean;
  topbarNavigation?: ReactNode;
  playerExit?: ReactNode;
  topbarStatus?: ReactNode;
  remoteTabletopId?: string;
  withBestiary?: boolean;
  waitingHint?: string;
}) {
  const [searchParams] = useSearchParams();
  const playerView = forcePlayerView || searchParams.get("view") === "players";
  const accountLibrary = useAccountLibrary(withBestiary && !playerView);

  return playerView ? (
    <PlayerScreen
      store={store}
      remoteTabletopId={remoteTabletopId}
      waitingHint={waitingHint}
      exitAction={playerExit}
    />
  ) : (
    <EditorApp
      store={store}
      topbarNavigation={topbarNavigation}
      topbarStatus={topbarStatus}
      remoteTabletopId={remoteTabletopId}
      renderBestiary={
        withBestiary
          ? (context: BestiaryPanelContext) => <CreatureDossier {...context} />
          : undefined
      }
      accountLibrary={accountLibrary}
    />
  );
}

export function GuestTabletopPage({
  playerView = false,
}: {
  playerView?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <TabletopSurface
      store={localTabletopStore}
      forcePlayerView={playerView}
      topbarNavigation={
        <>
          <TabletopExitButton
            label="Início"
            title="Voltar para a tela inicial — sua mesa continua salva neste navegador"
            onLeave={() => {
              void navigate("/", { replace: true });
            }}
          />

          <GuestUploadButton />
        </>
      }
    />
  );
}

export function RemoteTabletopPage({
  playerView = false,
}: {
  playerView?: boolean;
}) {
  const { id = "" } = useParams();
  const navigate = useNavigate();

  const loadTabletop = useCallback(() => getTabletop(id), [id]);
  const tabletop = useAsyncData(loadTabletop, [id]);
  const campaignId = tabletop.data?.campaignId ?? null;
  const membership = useCampaignMembership(campaignId ?? "");
  const roleKnown = campaignId !== null && !membership.pending;
  const member = roleKnown && membership.role === "player";

  const store = useMemo(
    () => (member ? memberTabletopStore : createRemoteTabletopStore(id)),
    [id, member],
  );

  if (tabletop.error) {
    return (
      <PageShell title="Mesa indisponível">
        <ErrorState message={tabletop.error} onRetry={tabletop.reload} />
        <Button
          type="button"
          variant="outline"
          onClick={() => void navigate("/campaigns", { replace: true })}
        >
          Voltar para as campanhas
        </Button>
      </PageShell>
    );
  }

  if (!roleKnown) {
    return (
      <PageShell title="Abrindo a mesa">
        <ListSkeleton rows={2} />
      </PageShell>
    );
  }

  const exitButton = (
    <TabletopExitButton
      label={member ? "Campanha" : "Mesas"}
      title={campaignId ? "Voltar para a campanha" : "Voltar para as campanhas"}
      onLeave={() => {
        void navigate(campaignId ? `/campaigns/${campaignId}` : "/campaigns", {
          replace: true,
        });
      }}
    />
  );

  return (
    <TabletopSurface
      store={store}
      forcePlayerView={playerView || member}
      remoteTabletopId={id}
      withBestiary={!member}
      waitingHint={
        member ? "A cena aparece assim que o mestre abrir a mesa." : undefined
      }
      topbarStatus={member ? undefined : <SyncIndicator tabletopId={id} />}
      topbarNavigation={exitButton}
      playerExit={exitButton}
    />
  );
}
