import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TabletopScene } from "../model";
import {
  ChevronIcon,
  CloseIcon,
  DuplicateIcon,
  PencilIcon,
  PlusIcon,
} from "../components/Icons";

export function SceneTabs({
  scenes,
  activeSceneId,
  collapsed = false,
  onToggleCollapsed,
  onSwitch,
  onRename,
  onDelete,
  onDuplicate,
  onAdd,
  onReorder,
}: {
  scenes: TabletopScene[];
  activeSceneId: string;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onSwitch: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: () => void;
  onAdd: () => void;
  onReorder?: (sourceId: string, targetId: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [dragOverSceneId, setDragOverSceneId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

  useEffect(() => {
    function handleGlobalKeyDown(event: globalThis.KeyboardEvent) {
      if (event.altKey && event.key >= "1" && event.key <= "9") {
        const index = parseInt(event.key, 10) - 1;
        if (index >= 0 && index < scenes.length) {
          event.preventDefault();
          onSwitch(scenes[index].id);
        }
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [scenes, onSwitch]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % scenes.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + scenes.length) % scenes.length;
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
      <Button
        type="button"
        variant="ghost"
        className="scene-add-button"
        aria-label="Adicionar cena"
        title="Adicionar cena"
        onClick={onAdd}
      >
        <PlusIcon size={20} />
      </Button>

      <div className="scene-tabs-scroll" role="tablist" aria-label="Cenas">
        {scenes.map((scene, index) => {
          const active = scene.id === activeSceneId;
          const editing = editingId === scene.id && !collapsed;
          const fallbackName = `Cena ${index + 1}`;
          
          return (
            <div
              key={scene.id}
              className={`scene-tab${active ? " is-active" : ""}${dragOverSceneId === scene.id ? " opacity-50" : ""}`}
              draggable
              onDragStart={(e) => {
                setDraggedSceneId(scene.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverSceneId(scene.id);
              }}
              onDragLeave={() => {
                setDragOverSceneId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverSceneId(null);
                if (draggedSceneId && draggedSceneId !== scene.id && onReorder) {
                  onReorder(draggedSceneId, scene.id);
                }
                setDraggedSceneId(null);
              }}
              onDragEnd={() => {
                setDraggedSceneId(null);
                setDragOverSceneId(null);
              }}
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
                  placeholder="Nome da cena"
                  aria-label={`Nome da cena ${index + 1}`}
                  onChange={(event) => onRename(scene.id, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "Escape") {
                      event.preventDefault();
                      setEditingId(null);
                      window.requestAnimationFrame(() => tabRefs.current.get(scene.id)?.focus());
                    }
                  }}
                  onBlur={() => setEditingId(null)}
                />
              ) : (
                <>
                  <span className={`scene-tab-name ${!scene.name ? "opacity-50 italic" : ""}`}>
                    {scene.name || "Cena sem nome"}
                  </span>
                  <div className="scene-tab-actions">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="scene-edit-button"
                      aria-label={`Renomear ${scene.name || fallbackName}`}
                      title="Renomear cena"
                      onClick={() => setEditingId(scene.id)}
                    >
                      <PencilIcon size={14} />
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
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="scene-tabs-actions">
        <Button type="button" variant="ghost" className="scene-duplicate-button" aria-label="Duplicar cena ativa" title="Duplicar cena ativa" onClick={onDuplicate}>
          <DuplicateIcon size={18} />
        </Button>
      </div>
    </nav>
  );
}
