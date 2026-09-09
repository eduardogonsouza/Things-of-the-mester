import { useEffect, useState, useMemo } from "react";
import { Command } from "cmdk";
import type { AudioLibraryItem, Tool, TabletopScene } from "@/helpers/model";
import type { PanelType } from "@/components/EditorToolbar";

export interface CommandItem {
  id: string;
  category:
    | "Ferramentas"
    | "Painéis"
    | "Cenas"
    | "Ações Rápidas"
    | "Dados"
    | "Sons";
  label: string;
  sublabel?: string;
  icon?: string;
  shortcut?: string;
  perform: () => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  onSelectTool,
  onTogglePanel,
  scenes = [],
  onSwitchScene,
  onQuickRoll,
  onCenterView,
  onTogglePlayerView,
  onToggleMonitor,
  onOpenOnboarding,
  sfxItems = [],
  onTriggerEffect,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (tool: Tool) => void;
  onTogglePanel: (panel: PanelType) => void;
  scenes?: TabletopScene[];
  onSwitchScene?: (id: string) => void;
  onQuickRoll?: (die: "d20" | "d6" | "d100") => void;
  onCenterView?: () => void;
  onTogglePlayerView?: () => void;
  onToggleMonitor?: () => void;
  onOpenOnboarding?: () => void;
  sfxItems?: AudioLibraryItem[];
  onTriggerEffect?: (itemId: string) => void;
}) {
  const [search, setSearch] = useState("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const commandItems = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: "tool-select",
        category: "Ferramentas",
        label: "Ferramenta: Selecionar",
        sublabel: "Selecionar e mover tokens/objetos",
        icon: "▶",
        shortcut: "V",
        perform: () => {
          onSelectTool("select");
          onClose();
        },
      },
      {
        id: "tool-pan",
        category: "Ferramentas",
        label: "Ferramenta: Mover Visão (Pan)",
        sublabel: "Arrastar o mapa",
        icon: "✋",
        shortcut: "H / Espaço",
        perform: () => {
          onSelectTool("pan");
          onClose();
        },
      },
      {
        id: "tool-token",
        category: "Ferramentas",
        label: "Ferramenta: Criar Token",
        sublabel: "Inserir token circular ou quadrado",
        icon: "⭕",
        shortcut: "T",
        perform: () => {
          onSelectTool("token");
          onClose();
        },
      },
      {
        id: "tool-object",
        category: "Ferramentas",
        label: "Ferramenta: Criar Objeto",
        sublabel: "Inserir objeto/prop decorativo",
        icon: "📦",
        shortcut: "O",
        perform: () => {
          onSelectTool("object");
          onClose();
        },
      },
      {
        id: "tool-template",
        category: "Ferramentas",
        label: "Gabaritos de área",
        sublabel: "Cone, esfera, linha e cubo para magias",
        icon: "🎯",
        shortcut: "E",
        perform: () => {
          onSelectTool("template");
          onClose();
        },
      },
      {
        id: "tool-door",
        category: "Ferramentas",
        label: "Portas e passagens",
        sublabel: "Segmento que abre e fecha, revelando a passagem",
        icon: "🚪",
        shortcut: "J",
        perform: () => {
          onSelectTool("door");
          onClose();
        },
      },
      {
        id: "tool-fog-hide",
        category: "Ferramentas",
        label: "Névoa: Ocultar Área",
        sublabel: "Pincelar névoa de guerra",
        icon: "🖌️",
        shortcut: "F",
        perform: () => {
          onSelectTool("fog-hide");
          onClose();
        },
      },
      {
        id: "tool-fog-reveal",
        category: "Ferramentas",
        label: "Névoa: Revelar Área",
        sublabel: "Apagar névoa de guerra",
        icon: "🧹",
        shortcut: "R",
        perform: () => {
          onSelectTool("fog-reveal");
          onClose();
        },
      },
      {
        id: "tool-draw",
        category: "Ferramentas",
        label: "Ferramenta: Caneta",
        sublabel: "Desenho livre sobre o mapa",
        icon: "🖊️",
        shortcut: "P",
        perform: () => {
          onSelectTool("draw");
          onClose();
        },
      },
      {
        id: "tool-measure",
        category: "Ferramentas",
        label: "Régua: Medir Distância",
        sublabel: "Trena métrica em grade",
        icon: "📏",
        shortcut: "M",
        perform: () => {
          onSelectTool("measure");
          onClose();
        },
      },
      {
        id: "tool-measure-area",
        category: "Ferramentas",
        label: "Régua: Medir Área de Efeito",
        sublabel: "Área de magias e explosões",
        icon: "🎯",
        shortcut: "A",
        perform: () => {
          onSelectTool("measure-area");
          onClose();
        },
      },
      {
        id: "panel-tokens",
        category: "Painéis",
        label: "Abrir Biblioteca de Tokens",
        sublabel: "Galeria de personagens e monstros",
        icon: "📚",
        perform: () => {
          onTogglePanel("library");
          onClose();
        },
      },
      {
        id: "panel-objects",
        category: "Painéis",
        label: "Abrir Biblioteca de Objetos",
        sublabel: "Props, mobílias e terrenos",
        icon: "🖼️",
        perform: () => {
          onTogglePanel("object-library");
          onClose();
        },
      },
      {
        id: "panel-background",
        category: "Painéis",
        label: "Abrir Fundo & Grade",
        sublabel: "Cores, imagem do mapa e alinhamento métrico",
        icon: "📐",
        perform: () => {
          onTogglePanel("background");
          onClose();
        },
      },
      {
        id: "panel-layers",
        category: "Painéis",
        label: "Abrir Camadas (Layers)",
        sublabel: "Ordem de profundidade do canvas",
        icon: "📑",
        perform: () => {
          onTogglePanel("layers");
          onClose();
        },
      },
      {
        id: "panel-dice",
        category: "Painéis",
        label: "Abrir Dados Poliédricos",
        sublabel: "Rolador rápido d4-d100",
        icon: "🎲",
        perform: () => {
          onTogglePanel("dice");
          onClose();
        },
      },
      {
        id: "panel-initiative",
        category: "Painéis",
        label: "Abrir Rastreador de Iniciativa",
        sublabel: "Controle de combate e turnos",
        icon: "⚔️",
        perform: () => {
          onTogglePanel("initiative");
          onClose();
        },
      },
      {
        id: "panel-audio",
        category: "Painéis",
        label: "Abrir Trilha & Efeitos Sonoros",
        sublabel: "Música ambiente da cena e sons disparáveis",
        icon: "🎵",
        shortcut: "S",
        perform: () => {
          onTogglePanel("audio");
          onClose();
        },
      },
      {
        id: "action-d20",
        category: "Dados",
        label: "Rolar d20",
        sublabel: "Rolar 1d20 imediatamente",
        icon: "🎲",
        perform: () => {
          onQuickRoll?.("d20");
          onClose();
        },
      },
      {
        id: "action-d6",
        category: "Dados",
        label: "Rolar d6",
        sublabel: "Rolar 1d6 imediatamente",
        icon: "🎲",
        perform: () => {
          onQuickRoll?.("d6");
          onClose();
        },
      },
      {
        id: "action-d100",
        category: "Dados",
        label: "Rolar d100 (%)",
        sublabel: "Rolar dados de porcentagem",
        icon: "🎲",
        perform: () => {
          onQuickRoll?.("d100");
          onClose();
        },
      },
      {
        id: "action-center",
        category: "Ações Rápidas",
        label: "Centralizar Mapa na Tela",
        sublabel: "Ajustar visualização e zoom",
        icon: "🎯",
        perform: () => {
          onCenterView?.();
          onClose();
        },
      },
      {
        id: "action-player-view",
        category: "Ações Rápidas",
        label: "Abrir Tela do Jogador",
        sublabel: "Nova aba para projetor/segundo monitor",
        icon: "📺",
        perform: () => {
          onTogglePlayerView?.();
          onClose();
        },
      },
      {
        id: "action-monitor",
        category: "Ações Rápidas",
        label: "Alternar Monitor PIP do Jogador",
        sublabel: "Janela miniatura da visão dos jogadores",
        icon: "👁️",
        perform: () => {
          onToggleMonitor?.();
          onClose();
        },
      },
      {
        id: "action-onboarding",
        category: "Ações Rápidas",
        label: "Guia de Boas-Vindas & Atalhos",
        sublabel: "Tutorial interativo e dicas de mestragem",
        icon: "❓",
        perform: () => {
          onOpenOnboarding?.();
          onClose();
        },
      },
    ];

    if (scenes.length > 0) {
      for (const sc of scenes) {
        list.push({
          id: `scene-${sc.id}`,
          category: "Cenas",
          label: `Ir para Cena: ${sc.name || "Sem Nome"}`,
          sublabel: `Alternar para o cenário "${sc.name}"`,
          icon: "🗺️",
          perform: () => {
            onSwitchScene?.(sc.id);
            onClose();
          },
        });
      }
    }

    for (const item of sfxItems) {
      list.push({
        id: `sfx-${item.id}`,
        category: "Sons",
        label: `Tocar efeito: ${item.name}`,
        sublabel: "Dispara este som imediatamente",
        icon: "🔊",
        perform: () => {
          onTriggerEffect?.(item.id);
          onClose();
        },
      });
    }

    return list;
  }, [
    scenes,
    onSelectTool,
    onTogglePanel,
    onSwitchScene,
    onQuickRoll,
    onCenterView,
    onTogglePlayerView,
    onToggleMonitor,
    onOpenOnboarding,
    onClose,
    sfxItems,
    onTriggerEffect,
  ]);

  const categories: Array<CommandItem["category"]> = [
    "Ferramentas",
    "Painéis",
    "Cenas",
    "Sons",
    "Dados",
    "Ações Rápidas",
  ];

  if (!isOpen) return null;

  return (
    <div className="command-palette-backdrop" onClick={onClose}>
      <div className="command-palette-card" onClick={(e) => e.stopPropagation()}>
        <Command label="Paleta de Comandos do Mester" className="w-full">
          <div className="command-palette-input-wrap">
            <span className="text-muted-foreground text-sm">🔍</span>
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Digite um comando, ferramenta ou cena... (Esc para fechar)"
              className="command-palette-input"
              autoFocus
            />
            <kbd className="command-palette-esc-badge" onClick={onClose}>
              ESC
            </kbd>
          </div>

          <Command.List className="command-palette-list">
            <Command.Empty className="command-palette-empty">
              Nenhum comando encontrado para &quot;{search}&quot;.
            </Command.Empty>

            {categories.map((cat) => {
              const catItems = commandItems.filter((i) => i.category === cat);
              if (catItems.length === 0) return null;

              return (
                <Command.Group key={cat} heading={cat} className="command-palette-group">
                  {catItems.map((item) => (
                    <Command.Item
                      key={item.id}
                      onSelect={item.perform}
                      className="command-palette-item"
                    >
                      <span className="command-palette-item-icon">{item.icon}</span>
                      <div className="min-w-0 flex-1 flex flex-col">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {item.label}
                        </span>
                        {item.sublabel && (
                          <span className="text-[10px] text-muted-foreground truncate">
                            {item.sublabel}
                          </span>
                        )}
                      </div>
                      {item.shortcut && (
                        <kbd className="command-palette-item-shortcut">
                          {item.shortcut}
                        </kbd>
                      )}
                    </Command.Item>
                  ))}
                </Command.Group>
              );
            })}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
