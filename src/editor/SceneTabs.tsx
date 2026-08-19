import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TabletopScene } from "../model";
import {
  CloseIcon,
  DuplicateIcon,
  EyeIcon,
  PencilIcon,
  PlusIcon,
} from "../components/Icons";

export function SceneTabs({
  scenes,
  activeSceneId,
  playerSceneId,
  onSwitch,
  onRename,
  onDelete,
  onDuplicate,
  onAdd,
  onSetPlayerScene,
}: {
  scenes: TabletopScene[];
  activeSceneId: string;
  playerSceneId: string | null;
  onSwitch: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: () => void;
  onAdd: () => void;
  onSetPlayerScene: (sceneId: string | null) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      nextIndex = (index + 1) % scenes.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      nextIndex = (index - 1 + scenes.length) % scenes.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = scenes.length - 1;
    else return;
    event.preventDefault();
    const next = scenes[nextIndex];
    onSwitch(next.id);
    window.requestAnimationFrame(() => tabRefs.current.get(next.id)?.focus());
  }

  return (
    <nav className="scene-tabs" aria-label="Cenas da mesa">
      <div className="scene-tabs-scroll" role="tablist" aria-label="Cenas">
        {scenes.map((scene, index) => {
          const active = scene.id === activeSceneId;
          const editing = editingId === scene.id;
          const fallbackName = `Cena ${index + 1}`;
          const shownToPlayers =
            playerSceneId === null ? active : playerSceneId === scene.id;
          const pinnedToPlayers = playerSceneId === scene.id;
          return (
            <div
              key={scene.id}
              className={`scene-tab${active ? " is-active" : ""}${
                shownToPlayers ? " is-player-scene" : ""
              }`}
            >
              <Button
                ref={(node) => {
                  if (node) tabRefs.current.set(scene.id, node);
                  else tabRefs.current.delete(scene.id);
                }}
                id={`scene-tab-${scene.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="tabletop-canvas-panel"
                aria-label={scene.name || fallbackName}
                tabIndex={active ? 0 : -1}
                variant="ghost"
                className="scene-tab-badge"
                title={`${scene.name || fallbackName}. Duplo clique para renomear.`}
                onClick={() => onSwitch(scene.id)}
                onDoubleClick={() => setEditingId(scene.id)}
                onKeyDown={(event) => moveFocus(event, index)}
              >
                <span aria-hidden="true">{index + 1}</span>
              </Button>
              {editing ? (
                <Input
                  ref={inputRef}
                  className="scene-tab-rename"
                  value={scene.name}
                  maxLength={48}
                  aria-label={`Nome da cena ${index + 1}`}
                  onChange={(event) => onRename(scene.id, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "Escape") {
                      event.preventDefault();
                      setEditingId(null);
                      window.requestAnimationFrame(() =>
                        tabRefs.current.get(scene.id)?.focus(),
                      );
                    }
                  }}
                  onBlur={(event) => {
                    if (!event.target.value.trim())
                      onRename(scene.id, fallbackName);
                    setEditingId(null);
                  }}
                />
              ) : (
                <span
                  className="scene-tab-name"
                  onClick={() => onSwitch(scene.id)}
                  onDoubleClick={() => setEditingId(scene.id)}
                >
                  {scene.name || fallbackName}
                </span>
              )}
              {!editing ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="scene-tab-button"
                  aria-label={`Renomear ${scene.name || fallbackName}`}
                  title="Renomear cena"
                  onClick={() => setEditingId(scene.id)}
                >
                  <PencilIcon size={13} />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className={`scene-player-button${
                  shownToPlayers ? " is-active" : ""
                }`}
                aria-pressed={pinnedToPlayers}
                aria-label={
                  pinnedToPlayers
                    ? `Voltar a seguir a cena ativa para os jogadores`
                    : `Mostrar ${scene.name || fallbackName} para os jogadores`
                }
                title={
                  pinnedToPlayers
                    ? "Os jogadores estão fixos nesta cena. Clique para voltar a seguir a cena ativa."
                    : shownToPlayers
                      ? "Os jogadores veem esta cena porque ela está ativa. Clique para fixá-la."
                      : "Mostrar esta cena para os jogadores"
                }
                onClick={() =>
                  onSetPlayerScene(pinnedToPlayers ? null : scene.id)
                }
              >
                <EyeIcon size={15} />
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="scene-close-button"
                aria-label={`Fechar ${scene.name || fallbackName}`}
                title="Fechar cena"
                disabled={scenes.length <= 1}
                onClick={() => onDelete(scene.id)}
              >
                <CloseIcon size={16} />
              </Button>
            </div>
          );
        })}
      </div>

      <div className="scene-tabs-actions">
        <Button
          type="button"
          variant="ghost"
          className="scene-duplicate-button"
          aria-label="Duplicar cena ativa"
          title="Duplicar cena ativa"
          onClick={onDuplicate}
        >
          <DuplicateIcon size={17} />
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="scene-add-button"
          aria-label="Adicionar cena"
          title="Adicionar cena"
          onClick={onAdd}
        >
          <PlusIcon size={18} />
        </Button>
      </div>
    </nav>
  );
}
