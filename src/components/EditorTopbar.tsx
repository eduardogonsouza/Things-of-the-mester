import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CheckIcon,
  CommandIcon,
  DownloadIcon,
  HelpCircleIcon,
  LogoMark,
  MinusIcon,
  PlusIcon,
  RedoIcon,
  UndoIcon,
  UploadIcon,
} from "./Icons";

interface TopbarActionButtonProps {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onClick?: () => void;
}

function TopbarActionButton({
  icon,
  label,
  shortcut,
  disabled = false,
  onClick,
}: TopbarActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={disabled}
            onClick={onClick}
            aria-label={label}
          >
            {icon}
          </Button>
        }
      />
      <TooltipContent>
        <p>
          {label}
          {shortcut ? <kbd className="ml-1">{shortcut}</kbd> : null}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

function SaveStatusIndicator({
  status,
  message,
}: {
  status?: "saving" | "saved" | "cloud-saved" | "error";
  message?: string;
}) {
  if (status === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-amber-400">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
        Salvando...
      </span>
    );
  }

  if (status === "cloud-saved") {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
        <CheckIcon size={12} />
        Nuvem
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground opacity-80">
      <span className="w-1.5 h-1.5 rounded-full bg-[#7b8bff]" />
      {message || "Salvo local"}
    </span>
  );
}

export function EditorTopbar({
  documentTitle,
  onRenameDocument,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomIn,
  onZoomOut,
  onCenterView,
  saveStatus = "saved",
  saveMessage,
  onOpenCommandPalette,
  onOpenOnboarding,
  onExport,
  onImport,
  className,
}: {
  documentTitle: string;
  onRenameDocument: (title: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onCenterView: () => void;
  saveStatus?: "saving" | "saved" | "cloud-saved" | "error";
  saveMessage?: string;
  onOpenCommandPalette: () => void;
  onOpenOnboarding: () => void;
  onExport: () => void;
  onImport: () => void;
  onNewDocument?: () => void;
  playerCount?: number;
  className?: string;
}) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(documentTitle);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitleDraft(documentTitle);
  }, [documentTitle]);

  useEffect(() => {
    if (isEditingTitle) {
      titleInputRef.current?.select();
    }
  }, [isEditingTitle]);

  const commitTitle = () => {
    setIsEditingTitle(false);
    if (titleDraft.trim() && titleDraft !== documentTitle) {
      onRenameDocument(titleDraft.trim());
    } else {
      setTitleDraft(documentTitle);
    }
  };

  const zoomPercent = Math.round(zoom * 100);

  return (
    <header className={`editor-topbar ${className || ""}`} aria-label="Barra Superior">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          className="flex items-center gap-2 text-primary cursor-pointer shrink-0 bg-transparent border-0 p-0"
          onClick={onOpenOnboarding}
          title="Mester Tabletop"
        >
          <LogoMark size={24} />
          <span className="text-sm font-extrabold tracking-tight text-foreground hidden sm:inline">
            MESTER
          </span>
        </button>

        <div className="w-px h-4.5 bg-border" />

        <div className="min-w-0">
          {isEditingTitle ? (
            <Input
              ref={titleInputRef}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setIsEditingTitle(false);
                  setTitleDraft(documentTitle);
                }
              }}
              className="h-7 text-xs font-semibold px-2 w-48"
              autoFocus
            />
          ) : (
            <button
              type="button"
              onClick={() => setIsEditingTitle(true)}
              className="bg-transparent border-0 text-foreground text-xs font-semibold px-2 py-1 rounded-md cursor-pointer text-left max-w-56 truncate flex items-center gap-1.5 hover:bg-white/5 transition-colors"
              title="Clique para renomear"
            >
              <span className="truncate">{documentTitle || "Mesa Sem Título"}</span>
              <span className="text-[10px] text-muted-foreground opacity-70">✏️</span>
            </button>
          )}
        </div>

        <SaveStatusIndicator status={saveStatus} message={saveMessage} />
      </div>

      <div className="flex items-center justify-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenCommandPalette}
          className="h-8 px-3 gap-2 bg-[#080e1a]/70 border-border text-muted-foreground text-xs hover:text-foreground hover:border-[#7b8bff]"
        >
          <CommandIcon size={14} />
          <span>Buscar ou Comandos</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-[10px] font-sans text-muted-foreground">
            Ctrl+K
          </kbd>
        </Button>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-0.5">
          <TopbarActionButton
            icon={<UndoIcon size={16} />}
            label="Desfazer"
            shortcut="Ctrl+Z"
            disabled={!canUndo}
            onClick={onUndo}
          />
          <TopbarActionButton
            icon={<RedoIcon size={16} />}
            label="Refazer"
            shortcut="Ctrl+Y"
            disabled={!canRedo}
            onClick={onRedo}
          />
        </div>

        <div className="w-px h-4.5 bg-border" />

        <div className="flex items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onZoomOut}
            title="Reduzir Zoom (Ctrl -)"
            aria-label="Reduzir Zoom"
          >
            <MinusIcon size={14} />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onCenterView}
            className="text-[11px] font-bold min-w-11 px-1"
            title="Centralizar e ajustar mapa (Shift+1)"
          >
            {zoomPercent}%
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onZoomIn}
            title="Aumentar Zoom (Ctrl +)"
            aria-label="Aumentar Zoom"
          >
            <PlusIcon size={14} />
          </Button>
        </div>

        <div className="w-px h-4.5 bg-border" />

        <TopbarActionButton
          icon={<DownloadIcon size={16} />}
          label="Exportar Mesa (.mester)"
          onClick={onExport}
        />
        <TopbarActionButton
          icon={<UploadIcon size={16} />}
          label="Importar Mesa (.mester)"
          onClick={onImport}
        />
        <TopbarActionButton
          icon={<HelpCircleIcon size={16} />}
          label="Guia de Boas-Vindas & Atalhos"
          onClick={onOpenOnboarding}
        />
      </div>
    </header>
  );
}
