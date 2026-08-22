import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { EditorApp } from "../App";
import { PlayerView } from "../PlayerView";
import { getTabletop } from "../api/tabletops";
import { useAsyncData } from "../hooks/useAsyncData";
import {
  createRemoteTabletopStore,
  localTabletopStore,
  type TabletopStore,
} from "../stores/tabletopStore";
import { requestSync } from "../sync/syncEngine";
import { ErrorState, PageShell } from "./AppShell";
import { GuestUploadButton } from "./GuestUploadButton";
import { SyncIndicator } from "./SyncIndicator";
import { TabletopExitButton } from "./TabletopExitButton";

function TabletopSurface({
  store,
  forcePlayerView = false,
  topbarNavigation,
  topbarStatus,
  remoteTabletopId,
}: {
  store: TabletopStore;
  forcePlayerView?: boolean;
  topbarNavigation?: ReactNode;
  topbarStatus?: ReactNode;
  remoteTabletopId?: string;
}) {
  const [searchParams] = useSearchParams();
  const playerView = forcePlayerView || searchParams.get("view") === "players";

  return playerView ? (
    <PlayerView store={store} remoteTabletopId={remoteTabletopId} />
  ) : (
    <EditorApp
      store={store}
      topbarNavigation={topbarNavigation}
      topbarStatus={topbarStatus}
      remoteTabletopId={remoteTabletopId}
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

  useEffect(() => {
    void requestSync(id);
  }, [id]);

  if (tabletop.error) {
    return (
      <PageShell title="Mesa indisponível">
        <ErrorState message={tabletop.error} onRetry={tabletop.reload} />
        <Button
          type="button"
          variant="outline"
          onClick={() => void navigate("/dashboard", { replace: true })}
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
            onLeave={async () => {
              await requestSync(id);
              void navigate(campaignId ? `/campaigns/${campaignId}` : "/dashboard", {
                replace: true,
              });
            }}
          />
        </>
      }
    />
  );
}
