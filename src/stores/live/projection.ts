import {
  normalizeTabletopDocument,
  projectSceneForPlayers,
  type TabletopDocument,
} from "@/helpers/model";
import {
  adoptImagePayloads,
  collectPlaceholderIds,
  dehydrateImages,
  hydrateImages,
  hydrateStoredImages,
  readStoredImagePayloads,
} from "@/stores/imageBlobStore";
import { findAssetIdForSource, resolveLiveAssets } from "@/stores/sync/assetPipeline";
import type { LiveAssetMap, LiveScene } from "@/stores/live/protocol";

export function liveImageScope(remoteTabletopId?: string): string {
  return remoteTabletopId ?? "local";
}

export function buildLiveScene(
  document: TabletopDocument,
  imageScope: string,
): LiveScene {
  const projected = projectSceneForPlayers(document);
  const objects = projected.objects.filter((object) => object.visible);
  const usedLibraryIds = new Set(objects.map((object) => object.libraryId));
  const scene: LiveScene = {
    title: projected.title,
    sceneId: projected.activeSceneId,
    world: projected.world,
    background: projected.background,
    grid: projected.grid,
    tokens: projected.tokens.filter((token) => token.visible),
    objects,
    objectLibrary: document.objectLibrary.filter((item) =>
      usedLibraryIds.has(item.id),
    ),
    fog: projected.fog,
    drawings: projected.drawings,
    templates: projected.templates,
    doors: projected.doors,
    darkness: projected.lighting.darkness,
  };

  return dehydrateImages(imageScope, scene, { onlyPersisted: true }).value;
}

export async function buildLiveAssets(
  scene: LiveScene,
  imageScope: string,
): Promise<LiveAssetMap | undefined> {
  const placeholders = new Set<string>();
  collectPlaceholderIds(scene, placeholders);
  if (placeholders.size === 0) return undefined;

  const payloads = await readStoredImagePayloads(imageScope, placeholders);
  const entries = await Promise.all(
    [...payloads].map(
      async ([placeholder, source]) =>
        [placeholder, await findAssetIdForSource(source)] as const,
    ),
  );

  const assets: LiveAssetMap = {};
  for (const [placeholder, assetId] of entries) {
    if (assetId) assets[placeholder] = assetId;
  }

  return Object.keys(assets).length > 0 ? assets : undefined;
}

export interface LiveAssetResolution {
  tabletopId: string;
  assets: LiveAssetMap;
}

export async function liveSceneToDocument(
  scene: LiveScene,
  imageScope: string,
  remote?: LiveAssetResolution,
): Promise<TabletopDocument> {
  let hydrated = await hydrateStoredImages(imageScope, scene);

  if (remote) {
    const missing = new Set<string>();
    collectPlaceholderIds(hydrated, missing);

    if (missing.size > 0) {
      const resolved = await resolveLiveAssets(
        remote.tabletopId,
        remote.assets,
        missing,
      ).catch(() => new Map<string, string>());

      if (resolved.size > 0) {
        adoptImagePayloads(resolved);
        hydrated = hydrateImages(hydrated);
      }
    }
  }

  return normalizeTabletopDocument({
    version: 2,
    title: hydrated.title,
    activeSceneId: hydrated.sceneId,
    updatedAt: new Date().toISOString(),
    playerSceneId: null,
    tokenLibrary: [],
    objectLibrary: hydrated.objectLibrary ?? [],
    audioLibrary: [],
    initiative: { combatants: [], round: 1, currentTurnIndex: 0 },
    scenes: [
      {
        id: hydrated.sceneId,
        name: hydrated.title,
        world: hydrated.world,
        background: hydrated.background,
        grid: hydrated.grid,
        objects: hydrated.objects,
        tokens: hydrated.tokens,
        fog: hydrated.fog,
        drawings: hydrated.drawings,
        templates: hydrated.templates,
        doors: hydrated.doors,
        lighting: { darkness: hydrated.darkness },
        audio: { trackId: null, volume: 0.8, playlist: [] },
      },
    ],
  });
}

export interface LiveSceneSources {
  title: string;
  sceneId: string;
  background: unknown;
  grid: unknown;
  tokens: unknown;
  objects: unknown;
  objectLibrary: unknown;
  fog: unknown;
  drawings: unknown;
  templates: unknown;
  doors: unknown;
  darkness: number;
}

export function readLiveSceneSources(
  document: TabletopDocument,
): LiveSceneSources {
  const projected = projectSceneForPlayers(document);
  return {
    title: projected.title,
    sceneId: projected.activeSceneId,
    background: projected.background,
    grid: projected.grid,
    tokens: projected.tokens,
    objects: projected.objects,
    objectLibrary: document.objectLibrary,
    fog: projected.fog,
    drawings: projected.drawings,
    templates: projected.templates,
    doors: projected.doors,
    darkness: projected.lighting.darkness,
  };
}

export function liveSourcesMatch(
  left: LiveSceneSources | null,
  right: LiveSceneSources,
): boolean {
  return (
    left !== null &&
    left.sceneId === right.sceneId &&
    left.title === right.title &&
    left.background === right.background &&
    left.grid === right.grid &&
    left.tokens === right.tokens &&
    left.objects === right.objects &&
    left.objectLibrary === right.objectLibrary &&
    left.fog === right.fog &&
    left.drawings === right.drawings &&
    left.templates === right.templates &&
    left.doors === right.doors &&
    left.darkness === right.darkness
  );
}
