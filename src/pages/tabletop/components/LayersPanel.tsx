import { useState } from "react";
import { Button } from "@/components/Button";
import { ScrollArea } from "@/components/ScrollArea";
import type { TabletopStackEntry } from "@/helpers/model";
import { LuCircleUserRound, LuEye, LuEyeClosed, LuImage, LuLock, LuLockOpen, LuX } from "react-icons/lu";

function entryKey(entry: TabletopStackEntry) {
  return `${entry.kind}:${entry.entity.id}`;
}

export function LayersPanel({
  entries,
  selectedTokenId,
  selectedObjectId,
  onSelect,
  onPatch,
  onReorder,
  onClose,
}: {
  entries: TabletopStackEntry[];
  selectedTokenId: string | null;
  selectedObjectId: string | null;
  onSelect: (kind: TabletopStackEntry["kind"], id: string) => void;
  onPatch: (kind: TabletopStackEntry["kind"], id: string, patch: { visible?: boolean; locked?: boolean }) => void;
  onReorder: (sourceKey: string, targetKey: string) => void;
  onClose: () => void;
}) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const frontFirst = [...entries].reverse();

  return (
    <aside className="layers-panel" aria-label="Camadas da cena">
      <header className="layers-panel-header">
        <div><span className="eyebrow">ORDEM DA CENA</span><h2>Camadas</h2></div>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar camadas" onClick={onClose}>
          <LuX size={18} />
        </Button>
      </header>
      <ScrollArea className="layers-panel-scroll">
        {frontFirst.length === 0 ? (
          <p className="layers-empty">Adicione tokens ou objetos para organizar a ordem visual.</p>
        ) : (
          <ul className="layers-list">
            {frontFirst.map((entry) => {
              const key = entryKey(entry);
              const selected = entry.kind === "token"
                ? entry.entity.id === selectedTokenId
                : entry.entity.id === selectedObjectId;
              return (
                <li
                  key={key}
                  className={`${selected ? "is-selected" : ""}${draggingKey === key ? " is-dragging" : ""}`}
                  draggable
                  onDragStart={(event) => {
                    setDraggingKey(key);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", key);
                  }}
                  onDragEnd={() => setDraggingKey(null)}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const source = event.dataTransfer.getData("text/plain") || draggingKey;
                    if (source && source !== key) onReorder(source, key);
                    setDraggingKey(null);
                  }}
                >
                  <button type="button" className="layer-main" onClick={() => onSelect(entry.kind, entry.entity.id)}>
                    {entry.kind === "token" ? <LuCircleUserRound size={16} /> : <LuImage size={16} />}
                    <span><b>{entry.entity.name || (entry.kind === "token" ? "Token" : "Objeto")}</b><small>{entry.kind === "token" ? "Token" : "Objeto"}</small></span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={entry.entity.visible ? `Ocultar ${entry.entity.name}` : `Mostrar ${entry.entity.name}`}
                    onClick={() => onPatch(entry.kind, entry.entity.id, { visible: !entry.entity.visible })}
                  >
                    {entry.entity.visible ? <LuEye size={16} /> : <LuEyeClosed size={16} />}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={entry.entity.locked ? `Desbloquear ${entry.entity.name}` : `Bloquear ${entry.entity.name}`}
                    onClick={() => onPatch(entry.kind, entry.entity.id, { locked: !entry.entity.locked })}
                  >
                    {entry.entity.locked ? <LuLock size={16} /> : <LuLockOpen size={16} />}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </ScrollArea>
      <p className="layers-panel-hint">Arraste para alterar a ordem de desenho.</p>
    </aside>
  );
}
