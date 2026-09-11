import type { TabletopDocument } from "@/helpers/model";

export interface TabletopChangeSet {
  changedSceneIds: string[];
  removedSceneIds: string[];
  librariesChanged: boolean;
}

export function emptyTabletopChangeSet(): TabletopChangeSet {
  return {
    changedSceneIds: [],
    removedSceneIds: [],
    librariesChanged: false,
  };
}

export function sceneTabletopChangeSet(sceneId: string): TabletopChangeSet {
  return {
    changedSceneIds: [sceneId],
    removedSceneIds: [],
    librariesChanged: false,
  };
}

export function diffTabletopChangeSet(
  before: TabletopDocument,
  after: TabletopDocument,
): TabletopChangeSet {
  const beforeScenes = new Map(before.scenes.map((scene) => [scene.id, scene]));
  const afterSceneIds = new Set(after.scenes.map((scene) => scene.id));

  return {
    changedSceneIds: after.scenes
      .filter((scene) => beforeScenes.get(scene.id) !== scene)
      .map((scene) => scene.id),
    removedSceneIds: before.scenes
      .filter((scene) => !afterSceneIds.has(scene.id))
      .map((scene) => scene.id),
    librariesChanged:
      before.tokenLibrary !== after.tokenLibrary ||
      before.objectLibrary !== after.objectLibrary ||
      before.audioLibrary !== after.audioLibrary,
  };
}

export function mergeTabletopChangeSets(
  base: TabletopChangeSet | null,
  next: TabletopChangeSet,
): TabletopChangeSet {
  const changed = new Set(base?.changedSceneIds ?? []);
  const removed = new Set(base?.removedSceneIds ?? []);

  for (const sceneId of next.removedSceneIds) {
    changed.delete(sceneId);
    removed.add(sceneId);
  }
  for (const sceneId of next.changedSceneIds) {
    removed.delete(sceneId);
    changed.add(sceneId);
  }

  return {
    changedSceneIds: [...changed],
    removedSceneIds: [...removed],
    librariesChanged:
      (base?.librariesChanged ?? false) || next.librariesChanged,
  };
}
