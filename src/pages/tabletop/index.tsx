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
  type TabletopStore,
} from "@/stores/tabletopStore";
import { ErrorState, PageShell } from "@/components/PageShell";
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
}: {
  store: TabletopStore;
  forcePlayerView?: boolean;
  topbarNavigation?: ReactNode;
  topbarStatus?: ReactNode;
  remoteTabletopId?: string;
  withBestiary?: boolean;
}) {
  const [searchParams] = useSearchParams();
  const playerView = forcePlayerView || searchParams.get("view") === "players";
  const accountLibrary = useAccountLibrary(withBestiary && !playerView);

  return playerView ? (
    <PlayerScreen store={store} remoteTabletopId={remoteTabletopId} />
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

  const store = useMemo(() => createRemoteTabletopStore(id), [id]);

  const loadTabletop = useCallback(() => getTabletop(id), [id]);
  const tabletop = useAsyncData(loadTabletop, [id]);
  const campaignId = tabletop.data?.campaignId ?? null;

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

  return (
    <TabletopSurface
      store={store}
      forcePlayerView={playerView}
      remoteTabletopId={id}
      withBestiary
      topbarStatus={<SyncIndicator tabletopId={id} />}
      topbarNavigation={
        <>
          <TabletopExitButton
            label="Mesas"
            title={
              campaignId
                ? "Voltar para as mesas da campanha"
                : "Voltar para as campanhas"
            }
            onLeave={() => {
              void navigate(campaignId ? `/campaigns/${campaignId}` : "/campaigns", {
                replace: true,
              });
            }}
          />
        </>
      }
    />
  );
}
