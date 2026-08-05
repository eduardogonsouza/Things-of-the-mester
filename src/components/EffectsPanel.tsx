import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Bird,
  Bug,
  ChevronDown,
  CircleDot,
  CircleDotDashed,
  CloudFog,
  CloudRain,
  Flame,
  FlameKindling,
  Leaf,
  Lightbulb,
  MapPin,
  Orbit,
  Plus,
  Snowflake,
  Sparkles,
  SunDim,
  Trash2,
  Waves,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  MAX_EFFECTS_PER_SCENE,
  type SceneEffect,
  type SceneEffectType,
} from "../model";

interface EffectsPanelProps {
  effects: SceneEffect[];
  positioningEffectId: string | null;
  onAdd: (type: SceneEffectType) => void;
  onPatch: (
    effectId: string,
    patch: Partial<SceneEffect>,
    recordHistory?: boolean,
  ) => void;
  onRemove: (effectId: string) => void;
  onPosition: (effectId: string) => void;
  onClose: () => void;
}

const EFFECT_OPTIONS: Array<{
  type: SceneEffectType;
  icon: LucideIcon;
  label: string;
  description: string;
}> = [
  { type: "fire", icon: Flame, label: "Fogo", description: "Chamas e brasas" },
  { type: "rain", icon: CloudRain, label: "Chuva", description: "Gotas inclinadas" },
  { type: "snow", icon: Snowflake, label: "Neve", description: "Flocos oscilantes" },
  { type: "smoke", icon: CloudFog, label: "Fumaça", description: "Névoa difusa" },
  {
    type: "sparkle",
    icon: Sparkles,
    label: "Brilho mágico",
    description: "Pontos luminosos",
  },
  { type: "light", icon: Lightbulb, label: "Iluminação", description: "Luz dinâmica" },
  { type: "embers", icon: FlameKindling, label: "Brasas", description: "Faíscas ascendentes" },
  { type: "fireflies", icon: Bug, label: "Vagalumes", description: "Luzes errantes" },
  { type: "dust", icon: SunDim, label: "Poeira", description: "Partículas suspensas" },
  { type: "leaves", icon: Leaf, label: "Folhas", description: "Folhas ao vento" },
  { type: "bubbles", icon: CircleDotDashed, label: "Bolhas", description: "Bolhas submersas" },
  { type: "lightning", icon: Zap, label: "Relâmpagos", description: "Descargas ramificadas" },
  { type: "aurora", icon: Waves, label: "Aurora", description: "Faixas celestes" },
  { type: "portal", icon: Orbit, label: "Portal arcano", description: "Anéis de energia" },
  { type: "ripple", icon: CircleDot, label: "Ondulações", description: "Círculos expansivos" },
  { type: "bats", icon: Bird, label: "Morcegos", description: "Enxame em voo" },
];

const POSITIONABLE_EFFECTS = new Set<SceneEffectType>([
  "fire",
  "light",
  "embers",
  "fireflies",
  "portal",
  "ripple",
  "bats",
]);

function effectOption(type: SceneEffectType) {
  return EFFECT_OPTIONS.find((option) => option.type === type)!;
}

function sliderNumber(value: number | readonly number[]): number {
  return typeof value === "number" ? value : (value[0] ?? 0);
}

interface EffectColorInputProps {
  value: string;
  label: string;
  onCommit: (color: string) => void;
}

function EffectColorInput({ value, label, onCommit }: EffectColorInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const commitRef = useRef(onCommit);
  const committedValueRef = useRef(value);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    commitRef.current = onCommit;
  }, [onCommit]);

  useEffect(() => {
    committedValueRef.current = value;
    setDraft(value);
    if (inputRef.current && inputRef.current.value !== value) {
      inputRef.current.value = value;
    }
  }, [value]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;

    const commitNativeChange = () => {
      const color = input.value;
      if (color !== committedValueRef.current) {
        committedValueRef.current = color;
        commitRef.current(color);
      }
    };
    input.addEventListener("change", commitNativeChange);
    return () => input.removeEventListener("change", commitNativeChange);
  }, []);

  const commitDraft = () => {
    if (draft !== committedValueRef.current) {
      committedValueRef.current = draft;
      commitRef.current(draft);
    }
  };

  return (
    <Label className="effect-color-field">
      <span>Cor</span>
      <span className="effect-color-control">
        <input
          ref={inputRef}
          type="color"
          defaultValue={value}
          aria-label={`Cor de ${label}`}
          onInput={(event) => setDraft(event.currentTarget.value)}
          onBlur={commitDraft}
        />
        <output>{draft.toUpperCase()}</output>
      </span>
    </Label>
  );
}

export function EffectsPanel({
  effects,
  positioningEffectId,
  onAdd,
  onPatch,
  onRemove,
  onPosition,
  onClose,
}: EffectsPanelProps) {
  const atLimit = effects.length >= MAX_EFFECTS_PER_SCENE;
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!addMenuOpen) return;

    const closeOnPointerDown = (event: PointerEvent) => {
      if (!addMenuRef.current?.contains(event.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAddMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [addMenuOpen]);

  return (
    <aside className="inspector effects-panel" aria-label="Efeitos visuais">
      <header className="inspector-header effects-panel-header">
        <div>
          <span className="eyebrow">CENÁRIO</span>
          <h2>Efeitos visuais</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="icon-button"
          aria-label="Fechar efeitos visuais"
          onClick={onClose}
        >
          <X size={17} />
        </Button>
      </header>

      <div className="effects-add-row">
        <div ref={addMenuRef} className="effects-add-picker">
          <Button
            type="button"
            variant="outline"
            className="effects-add-button"
            aria-label="Adicionar efeito"
            disabled={atLimit}
            aria-expanded={addMenuOpen}
            aria-haspopup="menu"
            onClick={() => setAddMenuOpen((open) => !open)}
          >
            <Plus size={16} />
            <span>Adicionar efeito</span>
            <ChevronDown
              size={15}
              className="effects-add-chevron"
              aria-hidden="true"
            />
          </Button>
          {addMenuOpen ? (
            <div className="effects-add-menu" role="menu">
              {EFFECT_OPTIONS.map((option) => {
                const EffectIcon = option.icon;
                return (
                  <button
                    key={option.type}
                    type="button"
                    role="menuitem"
                    className="effects-add-option"
                    onClick={() => {
                      onAdd(option.type);
                      setAddMenuOpen(false);
                    }}
                  >
                    <span className="effect-option-icon" aria-hidden="true">
                      <EffectIcon size={18} strokeWidth={1.8} />
                    </span>
                    <span>
                      <b>{option.label}</b>
                      <small>{option.description}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        <small>
          {effects.length}/{MAX_EFFECTS_PER_SCENE} efeitos nesta cena
        </small>
      </div>

      <ScrollArea className="inspector-scroll effects-scroll">
        <div className="effects-list">
          {effects.length === 0 ? (
            <div className="effects-empty">
              <Sparkles size={30} strokeWidth={1.5} aria-hidden="true" />
              <b>Nenhum efeito ativo</b>
              <p>Adicione clima, partículas ou iluminação a esta cena.</p>
            </div>
          ) : null}

          {effects.map((effect) => {
            const option = effectOption(effect.type);
            const EffectIcon = option.icon;
            const positioning = positioningEffectId === effect.id;
            return (
              <article
                key={effect.id}
                className={`effect-card${effect.enabled ? " is-enabled" : ""}${
                  positioning ? " is-positioning" : ""
                }`}
              >
                <div className="effect-card-heading">
                  <span className="effect-card-icon" aria-hidden="true">
                    <EffectIcon size={20} strokeWidth={1.8} />
                  </span>
                  <div>
                    <b>{option.label}</b>
                    <small>{effect.enabled ? "Visível" : "Desativado"}</small>
                  </div>
                  <Switch
                    size="sm"
                    checked={effect.enabled}
                    aria-label={`${effect.enabled ? "Desativar" : "Ativar"} ${
                      option.label
                    }`}
                    onCheckedChange={(enabled) =>
                      onPatch(effect.id, { enabled }, true)
                    }
                  />
                </div>

                <div className="effect-controls">
                  <Label className="range-field effect-range">
                    <span>
                      <b>Intensidade</b>
                      <output>{Math.round(effect.intensity * 100)}%</output>
                    </span>
                    <Slider
                      min={0}
                      max={1}
                      step={0.05}
                      value={effect.intensity}
                      aria-label={`Intensidade de ${option.label}`}
                      onValueChange={(value) =>
                        onPatch(
                          effect.id,
                          { intensity: sliderNumber(value) },
                          true,
                        )
                      }
                    />
                  </Label>

                  <Label className="range-field effect-range">
                    <span>
                      <b>Opacidade</b>
                      <output>{Math.round(effect.opacity * 100)}%</output>
                    </span>
                    <Slider
                      min={0}
                      max={1}
                      step={0.05}
                      value={effect.opacity}
                      aria-label={`Opacidade de ${option.label}`}
                      onValueChange={(value) =>
                        onPatch(
                          effect.id,
                          { opacity: sliderNumber(value) },
                          true,
                        )
                      }
                    />
                  </Label>

                  <EffectColorInput
                    value={effect.color}
                    label={option.label}
                    onCommit={(color) =>
                      onPatch(effect.id, { color }, true)
                    }
                  />
                </div>

                <div className="effect-card-actions">
                  {POSITIONABLE_EFFECTS.has(effect.type) ? (
                    <Button
                      type="button"
                      variant={positioning ? "default" : "outline"}
                      className="effect-position-button"
                      onClick={() => onPosition(effect.id)}
                    >
                      <MapPin size={14} />
                      {positioning
                        ? "Clique no mapa…"
                        : effect.position
                          ? "Reposicionar"
                          : "Posicionar"}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    className="effect-remove-button"
                    aria-label={`Remover ${option.label}`}
                    onClick={() => onRemove(effect.id)}
                  >
                    <Trash2 size={15} />
                    Remover
                  </Button>
                </div>
                {effect.position ? (
                  <small className="effect-position-readout">
                    Posição: {Math.round(effect.position.x)}, {Math.round(effect.position.y)}
                  </small>
                ) : null}
              </article>
            );
          })}
        </div>
      </ScrollArea>
    </aside>
  );
}
