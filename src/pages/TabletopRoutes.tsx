import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { EditorApp } from "../App";
import { PlayerView } from "../PlayerView";
import {
  createRemoteTabletopStore,
  localTabletopStore,
  type TabletopStore,
} from "../stores/tabletopStore";

/**
 * Monta o editor ou a tela dos jogadores para uma mesa.
 *
 * O botao "Jogadores" dentro do editor abre a mesma URL acrescida de
 * `?view=players`, comportamento anterior ao roteamento. Aceitar esse
 * parametro aqui mantem aquele botao funcionando sem mexer nas quase tres mil
 * linhas do `EditorApp`, enquanto os links diretos usam `/players`.
 */
function TabletopSurface({
  store,
  forcePlayerView = false,
}: {
  store: TabletopStore;
  forcePlayerView?: boolean;
}) {
  const [searchParams] = useSearchParams();
  const playerView = forcePlayerView || searchParams.get("view") === "players";

  return playerView ? <PlayerView store={store} /> : <EditorApp store={store} />;
}

/**
 * Modo convidado: uma mesa so, direto na tela do editor.
 *
 * Nao ha campanha, lista nem cadastro. Quem entra por aqui quer montar uma
 * mesa e jogar; tudo fica neste navegador.
 */
export function GuestTabletopPage({
  playerView = false,
}: {
  playerView?: boolean;
}) {
  return (
    <TabletopSurface store={localTabletopStore} forcePlayerView={playerView} />
  );
}

export function RemoteTabletopPage({
  playerView = false,
}: {
  playerView?: boolean;
}) {
  const { id = "" } = useParams();
  // Sem memo, cada render criaria um store novo e o editor recarregaria a mesa.
  const store = useMemo(() => createRemoteTabletopStore(id), [id]);

  return <TabletopSurface store={store} forcePlayerView={playerView} />;
}
