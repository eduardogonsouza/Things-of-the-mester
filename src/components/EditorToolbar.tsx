import React from "react";
import { Button } from "@/components/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/DropdownMenu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/Tooltip";
import type { Tool } from "@/helpers/model";
import { LuBox, LuBrush, LuCircleUserRound, LuCrosshair, LuDice5, LuDoorClosed, LuEllipsis, LuEraser, LuEye, LuGrid3X3, LuHand, LuImage, LuLayers, LuLibrary, LuMousePointer2, LuMusic, LuPen, LuPentagon, LuRuler, LuSwords, LuTv } from "react-icons/lu";

export type PanelType =
  | "library"
  | "object-library"
  | "background"
  | "layers"
  | "dice"
  | "initiative"
  | "audio"
  | "bestiary"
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
            aria-pressed={isActive}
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

function MoreMenuItem({
  icon,
  label,
  shortcut,
  isActive = false,
  onClick,
}: ToolbarButtonProps) {
  return (
    <DropdownMenuItem
      data-active={isActive ? "" : undefined}
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
      {shortcut ? <kbd>{shortcut}</kbd> : null}
    </DropdownMenuItem>
  );
}

export function EditorToolbar({
  tool,
  effectiveTool,
  spacePanning,
  panel,
  playerMonitorOpen,
  onSelectTool,
  onTogglePanel,
  onTogglePlayerMonitor,
  onOpenPlayerView,
  className,
}: {
  tool: Tool;
  effectiveTool: Tool;
  spacePanning?: boolean;
  panel: PanelType;
  playerMonitorOpen?: boolean;
  onSelectTool: (tool: Tool) => void;
  onTogglePanel: (panel: PanelType) => void;
  onTogglePlayerMonitor?: () => void;
  onOpenPlayerView?: () => void;
  className?: string;
}) {
  const isSelectActive = effectiveTool === "select" && !spacePanning;
  const isPanActive = effectiveTool === "pan";
  const measuring = tool === "measure" || tool === "measure-area";
  const moreIsActive = measuring || panel !== null || Boolean(playerMonitorOpen);

  const togglePanel = (target: Exclude<PanelType, null>) =>
    onTogglePanel(panel === target ? null : target);

  return (
    <nav
      className={`editor-toolbar ${className || ""}`}
      aria-label="Ferramentas do Tabletop"
    >
      <div className="toolbar-section" aria-label="Ferramentas">
        <ToolbarButton
          icon={<LuMousePointer2 size={20} />}
          label="Selecionar"
          shortcut="V"
          isActive={isSelectActive}
          onClick={() => onSelectTool("select")}
        />
        <ToolbarButton
          icon={<LuHand size={20} />}
          label="Mover Visão"
          shortcut="H / Espaço"
          isActive={isPanActive}
          onClick={() => onSelectTool("pan")}
        />

        <div className="toolbar-subdivider" />

        <ToolbarButton
          icon={<LuCircleUserRound size={20} />}
          label="Criar Token"
          shortcut="T"
          isActive={tool === "token"}
          onClick={() => onSelectTool("token")}
        />
        <ToolbarButton
          icon={<LuBox size={20} />}
          label="Criar Objeto"
          shortcut="O"
          isActive={tool === "object"}
          onClick={() => onSelectTool("object")}
        />

        <div className="toolbar-subdivider" />

        <ToolbarButton
          icon={<LuBrush size={20} />}
          label="Ocultar Névoa"
          shortcut="F"
          isActive={tool === "fog-hide"}
          onClick={() => onSelectTool("fog-hide")}
        />
        <ToolbarButton
          icon={<LuEraser size={20} />}
          label="Revelar Névoa"
          shortcut="R"
          isActive={tool === "fog-reveal"}
          onClick={() => onSelectTool("fog-reveal")}
        />
        <ToolbarButton
          icon={<LuDoorClosed size={20} />}
          label="Portas e passagens"
          shortcut="J"
          isActive={tool === "door"}
          onClick={() => onSelectTool("door")}
        />

        <div className="toolbar-subdivider" />

        <ToolbarButton
          icon={<LuPen size={20} />}
          label="Caneta"
          shortcut="P"
          isActive={tool === "draw"}
          onClick={() => onSelectTool("draw")}
        />
        <ToolbarButton
          icon={<LuCrosshair size={20} />}
          label="Gabaritos de área"
          shortcut="E"
          isActive={tool === "template"}
          onClick={() => onSelectTool("template")}
        />
      </div>

      <div className="toolbar-divider" />

      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={`toolbar-btn toolbar-more${
                      moreIsActive ? " is-active" : ""
                    }`}
                    aria-label="Medição, painéis e telas"
                  />
                }
              >
                {tool === "measure" ? (
                  <LuRuler size={20} />
                ) : tool === "measure-area" ? (
                  <LuPentagon size={20} />
                ) : (
                  <LuEllipsis size={20} />
                )}
              </DropdownMenuTrigger>
            }
          />
          <TooltipContent side="right">
            <p>Medição, painéis e telas</p>
          </TooltipContent>
        </Tooltip>

        <DropdownMenuContent
          className="toolbar-more-menu"
          side="right"
          align="start"
          sideOffset={10}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="toolbar-more-heading">
              Medição
            </DropdownMenuLabel>
            <MoreMenuItem
              icon={<LuRuler size={18} />}
              label="Régua de distância"
              shortcut="M"
              isActive={tool === "measure"}
              onClick={() => onSelectTool("measure")}
            />
            <MoreMenuItem
              icon={<LuPentagon size={18} />}
              label="Medir área de efeito"
              shortcut="A"
              isActive={tool === "measure-area"}
              onClick={() => onSelectTool("measure-area")}
            />
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuLabel className="toolbar-more-heading">
              Painéis do mestre
            </DropdownMenuLabel>
            <MoreMenuItem
              icon={<LuLibrary size={18} />}
              label="Biblioteca de tokens"
              isActive={panel === "library"}
              onClick={() => togglePanel("library")}
            />
            <MoreMenuItem
              icon={<LuImage size={18} />}
              label="Biblioteca de objetos"
              isActive={panel === "object-library"}
              onClick={() => togglePanel("object-library")}
            />
            <MoreMenuItem
              icon={<LuGrid3X3 size={18} />}
              label="Fundo e grade"
              isActive={panel === "background"}
              onClick={() => togglePanel("background")}
            />
            <MoreMenuItem
              icon={<LuLayers size={18} />}
              label="Camadas"
              isActive={panel === "layers"}
              onClick={() => togglePanel("layers")}
            />
            <MoreMenuItem
              icon={<LuDice5 size={18} />}
              label="Dados poliédricos"
              isActive={panel === "dice"}
              onClick={() => togglePanel("dice")}
            />
            <MoreMenuItem
              icon={<LuSwords size={18} />}
              label="Ordem de combate"
              isActive={panel === "initiative"}
              onClick={() => togglePanel("initiative")}
            />
            <MoreMenuItem
              icon={<LuMusic size={18} />}
              label="Trilha e efeitos sonoros"
              shortcut="S"
              isActive={panel === "audio"}
              onClick={() => togglePanel("audio")}
            />
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuLabel className="toolbar-more-heading">
              Tela dos jogadores
            </DropdownMenuLabel>
            <MoreMenuItem
              icon={<LuTv size={18} />}
              label="Monitor embutido"
              isActive={playerMonitorOpen}
              onClick={onTogglePlayerMonitor}
            />
            <MoreMenuItem
              icon={<LuEye size={18} />}
              label="Abrir em nova janela"
              onClick={onOpenPlayerView}
            />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
