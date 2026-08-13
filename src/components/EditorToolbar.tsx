import React from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Tool } from "../model";
import {
  BrushIcon,
  CursorIcon,
  DiceIcon,
  EraserIcon,
  EyeIcon,
  GridIcon,
  HandIcon,
  ImageIcon,
  LayersIcon,
  LibraryIcon,
  MeasureAreaIcon,
  MeasureIcon,
  NotesIcon,
  ObjectIcon,
  PresentIcon,
  SparklesIcon,
  SwordsIcon,
  TokenIcon,
  TvIcon,
} from "./Icons";

export type PanelType =
  | "tokens"
  | "library"
  | "objects"
  | "object-library"
  | "background"
  | "effects"
  | "layers"
  | "dice"
  | "initiative"
  | "notes"
  | null;

interface ToolbarButtonProps {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  isActive?: boolean;
  onClick?: () => void;
}

function ToolbarButton({
  icon,
  label,
  shortcut,
  isActive = false,
  onClick,
}: ToolbarButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={`toolbar-btn ${isActive ? "is-active" : ""}`}
            onClick={onClick}
            aria-label={label}
          >
            {icon}
          </Button>
        }
      />
      <TooltipContent side="right">
        <p>
          {label}
          {shortcut ? <kbd className="ml-1.5">{shortcut}</kbd> : null}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

export function EditorToolbar({
  tool,
  effectiveTool,
  spacePanning,
  panel,
  playerMonitorOpen,
  gridVisible,
  onSelectTool,
  onTogglePanel,
  onTogglePlayerMonitor,
  onOpenPlayerView,
  onTogglePresentation,
  onToggleGrid,
  onOpenCommandPalette,
  onOpenOnboarding,
  className,
}: {
  tool: Tool;
  effectiveTool: Tool;
  spacePanning?: boolean;
  panel: PanelType;
  playerMonitorOpen?: boolean;
  gridVisible?: boolean;
  onSelectTool: (tool: Tool) => void;
  onTogglePanel: (panel: PanelType) => void;
  onTogglePlayerMonitor?: () => void;
  onOpenPlayerView?: () => void;
  onTogglePresentation?: () => void;
  onToggleGrid?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenOnboarding?: () => void;
  className?: string;
}) {
  const isSelectActive = effectiveTool === "select" && !spacePanning;
  const isPanActive = effectiveTool === "pan";

  return (
    <nav className={`editor-toolbar ${className || ""}`} aria-label="Ferramentas do Tabletop">
      <div className="toolbar-section" aria-label="Telas e Monitores">
        <ToolbarButton
          icon={<TvIcon size={20} />}
          label="Monitor do Jogador (PIP)"
          isActive={playerMonitorOpen}
          onClick={onTogglePlayerMonitor}
        />
        <ToolbarButton
          icon={<EyeIcon size={20} />}
          label="Tela do Jogador (Nova Aba)"
          onClick={onOpenPlayerView}
        />
        <ToolbarButton
          icon={<PresentIcon size={20} />}
          label="Modo Apresentação"
          shortcut="F11"
          onClick={onTogglePresentation}
        />
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-section" aria-label="Ferramentas">
        <ToolbarButton
          icon={<CursorIcon size={20} />}
          label="Selecionar"
          shortcut="V"
          isActive={isSelectActive}
          onClick={() => onSelectTool("select")}
        />
        <ToolbarButton
          icon={<HandIcon size={20} />}
          label="Mover Visão"
          shortcut="H / Espaço"
          isActive={isPanActive}
          onClick={() => onSelectTool("pan")}
        />

        <div className="toolbar-subdivider" />

        <ToolbarButton
          icon={<TokenIcon size={20} />}
          label="Criar Token"
          shortcut="T"
          isActive={tool === "token"}
          onClick={() => onSelectTool("token")}
        />
        <ToolbarButton
          icon={<ObjectIcon size={20} />}
          label="Criar Objeto"
          shortcut="O"
          isActive={tool === "object"}
          onClick={() => onSelectTool("object")}
        />

        <div className="toolbar-subdivider" />

        <ToolbarButton
          icon={<BrushIcon size={20} />}
          label="Ocultar Névoa"
          shortcut="F"
          isActive={tool === "fog-hide"}
          onClick={() => onSelectTool("fog-hide")}
        />
        <ToolbarButton
          icon={<EraserIcon size={20} />}
          label="Revelar Névoa"
          shortcut="R"
          isActive={tool === "fog-reveal"}
          onClick={() => onSelectTool("fog-reveal")}
        />

        <div className="toolbar-subdivider" />

        <ToolbarButton
          icon={<MeasureIcon size={20} />}
          label="Régua de Distância"
          shortcut="M"
          isActive={tool === "measure"}
          onClick={() => onSelectTool("measure")}
        />
        <ToolbarButton
          icon={<MeasureAreaIcon size={20} />}
          label="Medir Área de Efeito"
          isActive={tool === "measure-area"}
          onClick={() => onSelectTool("measure-area")}
        />
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-section" aria-label="Painéis do Mestre">
        <ToolbarButton
          icon={<LibraryIcon size={20} />}
          label="Biblioteca de Tokens"
          shortcut="B"
          isActive={panel === "tokens" || panel === "library"}
          onClick={() => onTogglePanel(panel === "tokens" || panel === "library" ? null : "tokens")}
        />
        <ToolbarButton
          icon={<ImageIcon size={20} />}
          label="Biblioteca de Objetos"
          isActive={panel === "objects" || panel === "object-library"}
          onClick={() => onTogglePanel(panel === "objects" || panel === "object-library" ? null : "objects")}
        />
        <ToolbarButton
          icon={<GridIcon size={20} />}
          label="Fundo & Grade"
          shortcut="G"
          isActive={panel === "background"}
          onClick={() => onTogglePanel(panel === "background" ? null : "background")}
        />
        <ToolbarButton
          icon={<SparklesIcon size={20} />}
          label="Efeitos Climáticos"
          shortcut="E"
          isActive={panel === "effects"}
          onClick={() => onTogglePanel(panel === "effects" ? null : "effects")}
        />
        <ToolbarButton
          icon={<LayersIcon size={20} />}
          label="Camadas"
          shortcut="L"
          isActive={panel === "layers"}
          onClick={() => onTogglePanel(panel === "layers" ? null : "layers")}
        />

        <div className="toolbar-subdivider" />

        <ToolbarButton
          icon={<DiceIcon size={20} />}
          label="Dados Poliédricos"
          shortcut="D"
          isActive={panel === "dice"}
          onClick={() => onTogglePanel(panel === "dice" ? null : "dice")}
        />
        <ToolbarButton
          icon={<SwordsIcon size={20} />}
          label="Rastreador de Iniciativa"
          shortcut="I"
          isActive={panel === "initiative"}
          onClick={() => onTogglePanel(panel === "initiative" ? null : "initiative")}
        />
        <ToolbarButton
          icon={<NotesIcon size={20} />}
          label="Anotações do Mestre"
          shortcut="N"
          isActive={panel === "notes"}
          onClick={() => onTogglePanel(panel === "notes" ? null : "notes")}
        />
      </div>
    </nav>
  );
}
