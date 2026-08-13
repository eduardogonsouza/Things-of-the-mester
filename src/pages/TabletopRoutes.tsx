import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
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
import { GuestUploadButton } from "./GuestUploadButton";
import { SyncIndicator } from "./SyncIndicator";
import { TabletopExitButton } from "./TabletopExitButton";

function TabletopSurface({
  store,
  forcePlayerView = false,
  topbarNavigation,
  topbarStatus,
}: {
  store: TabletopStore;
  forcePlayerView?: boolean;
  topbarNavigation?: ReactNode;
  topbarStatus?: ReactNode;
}) {
  const [searchParams] = useSearchParams();
  const playerView = forcePlayerView || searchParams.get("view") === "players";

  return playerView ? (
    <PlayerView store={store} />
  ) : (
    <EditorApp
      store={store}
      topbarNavigation={topbarNavigation}
      topbarStatus={topbarStatus}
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
          {/* Só aparece quando há backend configurado. */}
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

  return (
    <TabletopSurface
      store={store}
      forcePlayerView={playerView}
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
