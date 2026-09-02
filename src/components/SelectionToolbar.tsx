import { Button } from "@/components/ui/button";
import { GroupIcon, UngroupIcon } from "./Icons";

export type SelectionAlignMode =
  | "left"
  | "center-x"
  | "right"
  | "top"
  | "center-y"
  | "bottom";

interface SelectionToolbarProps {
  tokenCount: number;
  objectCount: number;
  canGroup: boolean;
  canUngroup: boolean;
  onAlign: (mode: SelectionAlignMode) => void;
  onDistribute: (axis: "horizontal" | "vertical") => void;
  onGroup: () => void;
  onUngroup: () => void;
  onClear: () => void;
}

const ALIGN_ACTIONS: Array<{
  mode: SelectionAlignMode;
  label: string;
  glyph: string;
}> = [
  { mode: "left", label: "Alinhar à esquerda", glyph: "⇤" },
  { mode: "center-x", label: "Centralizar na horizontal", glyph: "⇹" },
  { mode: "right", label: "Alinhar à direita", glyph: "⇥" },
  { mode: "top", label: "Alinhar ao topo", glyph: "⤒" },
  { mode: "center-y", label: "Centralizar na vertical", glyph: "⇳" },
  { mode: "bottom", label: "Alinhar à base", glyph: "⤓" },
];

export function SelectionToolbar({
  tokenCount,
  objectCount,
  canGroup,
  canUngroup,
  onAlign,
  onDistribute,
  onGroup,
  onUngroup,
  onClear,
}: SelectionToolbarProps) {
  const total = tokenCount + objectCount;
  const canDistribute = total >= 3;

  return (
    <div className="selection-toolbar" role="toolbar" aria-label="Ações da seleção">
      <span className="selection-toolbar-count">{total} selecionados</span>

      <span className="selection-toolbar-divider" aria-hidden="true" />

      <div className="selection-toolbar-group">
        {ALIGN_ACTIONS.map(({ mode, label, glyph }) => (
          <Button
            key={mode}
            type="button"
            variant="ghost"
            size="icon-xs"
            className="selection-toolbar-button"
            aria-label={label}
            title={label}
            onClick={() => onAlign(mode)}
          >
            <b aria-hidden="true">{glyph}</b>
          </Button>
        ))}
      </div>

      <span className="selection-toolbar-divider" aria-hidden="true" />

      <div className="selection-toolbar-group">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="selection-toolbar-button"
          aria-label="Distribuir na horizontal"
          title={
            canDistribute
              ? "Distribuir na horizontal"
              : "Distribuir precisa de 3 itens"
          }
          disabled={!canDistribute}
          onClick={() => onDistribute("horizontal")}
        >
          <b aria-hidden="true">⇿</b>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="selection-toolbar-button"
          aria-label="Distribuir na vertical"
          title={
            canDistribute
              ? "Distribuir na vertical"
              : "Distribuir precisa de 3 itens"
          }
          disabled={!canDistribute}
          onClick={() => onDistribute("vertical")}
        >
          <b aria-hidden="true">⇕</b>
        </Button>
      </div>

      <span className="selection-toolbar-divider" aria-hidden="true" />

      <div className="selection-toolbar-group">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="selection-toolbar-action"
          disabled={!canGroup}
          title={
            canGroup ? "Agrupar tokens" : "Agrupar precisa de 2 tokens livres"
          }
          onClick={onGroup}
        >
          <GroupIcon size={15} />
          Agrupar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="selection-toolbar-action"
          disabled={!canUngroup}
          title={canUngroup ? "Desagrupar" : "Nenhum grupo na seleção"}
          onClick={onUngroup}
        >
          <UngroupIcon size={15} />
          Desagrupar
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="selection-toolbar-action"
        onClick={onClear}
      >
        Limpar
      </Button>
    </div>
  );
}
