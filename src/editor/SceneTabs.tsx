import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TabletopScene } from "../model";
import {
  ChevronIcon,
  CloseIcon,
  DuplicateIcon,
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
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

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
        <span>Nova cena</span>
      </Button>

      <div className="scene-tabs-scroll" role="tablist" aria-label="Cenas">
        {scenes.map((scene, index) => {
          const active = scene.id === activeSceneId;
          const editing = editingId === scene.id && !collapsed;
          return (
            <div
              key={scene.id}
              className={`scene-tab${active ? " is-active" : ""}`}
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
                aria-label={scene.name || `Cena ${index + 1}`}
                tabIndex={active ? 0 : -1}
                variant="ghost"
                className="scene-tab-badge"
                title={`${scene.name || `Cena ${index + 1}`}${collapsed ? "" : ". Duplo clique para renomear."}`}
                onClick={() => onSwitch(scene.id)}
                onDoubleClick={() => {
                  if (!collapsed) setEditingId(scene.id);
                }}
                onKeyDown={(event) => moveFocus(event, index)}
              >
                <span aria-hidden="true">{index + 1}</span>
              </Button>
              {!collapsed ? (
                editing ? (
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
                        window.requestAnimationFrame(() => tabRefs.current.get(scene.id)?.focus());
                      }
                    }}
                    onBlur={(event) => {
                      if (!event.target.value.trim()) onRename(scene.id, `Cena ${index + 1}`);
                      setEditingId(null);
                    }}
                  />
                ) : (
                  <span className="scene-tab-name">
                    {scene.name || `Cena ${index + 1}`}
                  </span>
                )
              ) : null}
              {!collapsed ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="scene-close-button"
                  aria-label={`Fechar ${scene.name || `Cena ${index + 1}`}`}
                  disabled={scenes.length <= 1}
                  onClick={() => onDelete(scene.id)}
                >
                  <CloseIcon size={16} />
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>

      {!collapsed ? (
        <div className="scene-tabs-actions">
          <Button type="button" variant="ghost" className="scene-duplicate-button" aria-label="Duplicar cena ativa" title="Duplicar cena ativa" onClick={onDuplicate}>
            <DuplicateIcon size={16} />
            <span>Duplicar cena</span>
          </Button>
        </div>
      ) : null}

      <Button
        type="button"
        variant="ghost"
        className="scene-rail-toggle"
        aria-label={collapsed ? "Expandir cenas" : "Recolher cenas"}
        aria-expanded={!collapsed}
        title={collapsed ? "Expandir cenas" : "Recolher cenas"}
        onClick={onToggleCollapsed}
      >
        <ChevronIcon size={18} />
        <span>{collapsed ? "Expandir cenas" : "Recolher cenas"}</span>
      </Button>
    </nav>
  );
}
