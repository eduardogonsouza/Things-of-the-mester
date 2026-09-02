import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CloseIcon,
  UploadIcon,
  PlusIcon,
  CheckIcon,
  DuplicateIcon,
  TrashIcon,
} from "./Icons";
import { ConditionPicker, ConditionBadgesList } from "./ConditionBadges";
import type { TokenEntity, TabletopDocument } from "../model";

const TOKEN_COLORS = [
  "#263238",
  "#2962ff",
  "#00c853",
  "#ffd600",
  "#ff6d00",
  "#d50000",
  "#aa00ff",
  "#00b0ff",
  "#00bfa5",
  "#aeea00",
  "#ffab00",
  "#ff3d00",
  "#c51162",
  "#6200ea",
  "#304ffe",
  "#0091ea",
];

const MAX_IMAGE_FILE_SIZE_MB = 10;
const MAX_TOKEN_IMAGE_VARIANTS = 9;
const MIN_TOKEN_SIZE = 12;
const MAX_TOKEN_SIZE = 600;
const TOKEN_CELL_PRESETS = [1, 2, 3];

const FACING_DIRECTIONS: Array<{
  degrees: number | null;
  label: string;
  glyph: string;
  column: number;
  row: number;
}> = [
  { degrees: 315, label: "Noroeste", glyph: "↖", column: 1, row: 1 },
  { degrees: 0, label: "Norte", glyph: "↑", column: 2, row: 1 },
  { degrees: 45, label: "Nordeste", glyph: "↗", column: 3, row: 1 },
  { degrees: 270, label: "Oeste", glyph: "←", column: 1, row: 2 },
  { degrees: null, label: "Sem direção", glyph: "•", column: 2, row: 2 },
  { degrees: 90, label: "Leste", glyph: "→", column: 3, row: 2 },
  { degrees: 225, label: "Sudoeste", glyph: "↙", column: 1, row: 3 },
  { degrees: 180, label: "Sul", glyph: "↓", column: 2, row: 3 },
  { degrees: 135, label: "Sudeste", glyph: "↘", column: 3, row: 3 },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function cellsForSize(size: number, cellSize: number): number | null {
  if (cellSize <= 0) return null;
  const cells = size / cellSize;
  const rounded = Math.round(cells);
  return Math.abs(cells - rounded) < 0.02 ? rounded : null;
}

interface TokenInspectorProps {
  tabletop: TabletopDocument;
  selectedToken: TokenEntity;
  onClose: () => void;
  onPatchToken: (
    tokenId: string,
    patch: Partial<TokenEntity>,
    commitToHistory: boolean
  ) => void;
  onDuplicateToken: () => void;
  onMoveTokenBackward: () => void;
  onMoveTokenForward: () => void;
  onDeleteToken: () => void;
  onChooseTokenImage: () => void;
  onAddTokenVariant: () => void;
  onRemoveTokenVariant: (index: number) => void;
  onApplyTokenVariant: (index: number) => void;
  onRemoveTokenImage: () => void;
}

export function TokenInspector({
  tabletop,
  selectedToken,
  onClose,
  onPatchToken,
  onDuplicateToken,
  onMoveTokenBackward,
  onMoveTokenForward,
  onDeleteToken,
  onChooseTokenImage,
  onAddTokenVariant,
  onRemoveTokenVariant,
  onApplyTokenVariant,
  onRemoveTokenImage,
}: TokenInspectorProps) {
  const [activeTab, setActiveTab] = useState<"general" | "conditions" | "variants">("general");

  return (
    <aside className="inspector animate-slide-in-right" aria-label="Propriedades do token">
      <div className="inspector-header">
        <div className="flex flex-col min-w-0">
          <span className="eyebrow">TOKEN SELECIONADO</span>
          <h2 className="truncate">{selectedToken.name}</h2>
          {selectedToken.conditions && selectedToken.conditions.length > 0 && (
            <ConditionBadgesList conditions={selectedToken.conditions} />
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="icon-button subtle"
          aria-label="Fechar propriedades"
          onClick={onClose}
        >
          <CloseIcon size={16} />
        </Button>
      </div>

      <div className="inspector-tabs-nav">
        <button
          type="button"
          className={`inspector-tab-btn ${activeTab === "general" ? "is-active" : ""}`}
          onClick={() => setActiveTab("general")}
        >
          Geral
        </button>
        <button
          type="button"
          className={`inspector-tab-btn ${activeTab === "conditions" ? "is-active" : ""}`}
          onClick={() => setActiveTab("conditions")}
        >
          Condições {selectedToken.conditions?.length ? `(${selectedToken.conditions.length})` : ""}
        </button>
        <button
          type="button"
          className={`inspector-tab-btn ${activeTab === "variants" ? "is-active" : ""}`}
          onClick={() => setActiveTab("variants")}
        >
          Variantes {selectedToken.variants?.length ? `(${selectedToken.variants.length})` : ""}
        </button>
      </div>

      <ScrollArea className="inspector-scroll">
        {activeTab === "general" && (
          <>
            <section className="inspector-section token-visual-row">
              <Button
                type="button"
                variant="ghost"
                className="token-preview"
                style={{ backgroundColor: selectedToken.color }}
                onClick={onChooseTokenImage}
                aria-label="Alterar imagem do token"
              >
                {selectedToken.imageDataUrl ? (
                  <img src={selectedToken.imageDataUrl} alt="" />
                ) : (
                  <span>
                    {selectedToken.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0] ?? "")
                      .join("")
                      .toUpperCase() || "T"}
                  </span>
                )}
                <i>
                  <UploadIcon size={14} />
                </i>
              </Button>
              <div>
                <strong>Aparência</strong>
                <p>PNG, JPEG, WebP ou GIF animado · até {MAX_IMAGE_FILE_SIZE_MB} MB.</p>
                {selectedToken.imageDataUrl ? (
                  <Button
                    type="button"
                    variant="link"
                    className="text-button danger"
                    onClick={onRemoveTokenImage}
                  >
                    Remover imagem
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="link"
                    className="text-button"
                    onClick={onChooseTokenImage}
                  >
                    Escolher imagem
                  </Button>
                )}
              </div>
            </section>

            <section className="inspector-section">
              <Label className="field">
                <span>Nome</span>
                <Input
                  type="text"
                  value={selectedToken.name}
                  maxLength={48}
                  onChange={(event) =>
                    onPatchToken(
                      selectedToken.id,
                      { name: event.target.value || "Token" },
                      false
                    )
                  }
                />
              </Label>

              <div className="field mt-2">
                <span className="text-[11px] font-semibold text-foreground">Pontos de Vida (HP)</span>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    type="number"
                    className="h-8 text-xs text-center"
                    placeholder="Atual"
                    value={selectedToken.hp?.current ?? ""}
                    onChange={(e) => {
                      const val = e.target.value === "" ? 0 : parseInt(e.target.value, 10);
                      onPatchToken(
                        selectedToken.id,
                        {
                          hp: {
                            current: val,
                            max: selectedToken.hp?.max ?? val,
                          },
                        },
                        false
                      );
                    }}
                  />
                  <span className="text-xs text-muted-foreground font-bold">/</span>
                  <Input
                    type="number"
                    className="h-8 text-xs text-center"
                    placeholder="Máx"
                    value={selectedToken.hp?.max ?? ""}
                    onChange={(e) => {
                      const val = e.target.value === "" ? 0 : parseInt(e.target.value, 10);
                      onPatchToken(
                        selectedToken.id,
                        {
                          hp: {
                            current: selectedToken.hp?.current ?? val,
                            max: val,
                          },
                        },
                        false
                      );
                    }}
                  />
                </div>
                <label className="token-hp-visibility">
                  <input
                    type="checkbox"
                    checked={selectedToken.hpHiddenFromPlayers === true}
                    onChange={(event) =>
                      onPatchToken(
                        selectedToken.id,
                        { hpHiddenFromPlayers: event.target.checked },
                        true
                      )
                    }
                  />
                  <span>Esconder a barra de vida dos jogadores</span>
                </label>
              </div>

              <div className="field mt-2">
                <span>Cor</span>
                <div className="swatch-list">
                  {TOKEN_COLORS.map((color) => (
                    <Button
                      key={color}
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className={`color-swatch${
                        selectedToken.color === color ? " is-selected" : ""
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Usar cor ${color}`}
                      onClick={() => onPatchToken(selectedToken.id, { color }, true)}
                    >
                      {selectedToken.color === color ? <CheckIcon size={13} /> : null}
                    </Button>
                  ))}
                  <Label className="color-swatch custom-color" title="Cor personalizada">
                    <input
                      type="color"
                      value={selectedToken.color}
                      aria-label="Cor personalizada"
                      onChange={(event) =>
                        onPatchToken(
                          selectedToken.id,
                          { color: event.target.value },
                          false
                        )
                      }
                    />
                    <PlusIcon size={14} />
                  </Label>
                </div>
              </div>

              <div className="field mt-2">
                <span>Recorte e fundo</span>
                <ToggleGroup
                  className="token-frame-options"
                  value={[selectedToken.frame]}
                  onValueChange={(value) => {
                    const frame = value[0];
                    if (frame === "circle" || frame === "square" || frame === "none") {
                      onPatchToken(selectedToken.id, { frame }, true);
                    }
                  }}
                  variant="outline"
                  spacing={0}
                >
                  {(
                    [
                      ["circle", "Circular"],
                      ["square", "Quadrado"],
                      ["none", "Transparente"],
                    ] as const
                  ).map(([frame, label]) => (
                    <ToggleGroupItem
                      key={frame}
                      value={frame}
                      className={`token-frame-option${
                        selectedToken.frame === frame ? " is-active" : ""
                      }`}
                    >
                      <i className={`frame-preview ${frame}`} aria-hidden="true" />
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            </section>

            <section className="inspector-section">
              <Label className="range-field">
                <span>
                  <b>Opacidade</b>
                  <output>{Math.round(selectedToken.opacity * 100)}%</output>
                </span>
                <Slider
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selectedToken.opacity}
                  onValueChange={(value) =>
                    onPatchToken(
                      selectedToken.id,
                      { opacity: typeof value === "number" ? value : value[0] },
                      false
                    )
                  }
                />
              </Label>
              <Label className="range-field">
                <span>
                  <b>Tamanho</b>
                  <output>{Math.round(selectedToken.size)} px</output>
                </span>
                <Slider
                  min={24}
                  max={240}
                  step={2}
                  value={selectedToken.size}
                  onValueChange={(value) =>
                    onPatchToken(
                      selectedToken.id,
                      { size: typeof value === "number" ? value : value[0] },
                      false
                    )
                  }
                />
              </Label>
              <div className="field">
                <span>Ajustar à grade</span>
                <div className="token-cell-actions">
                  {TOKEN_CELL_PRESETS.map((cells) => {
                    const targetSize = clamp(
                      tabletop.grid.size * cells,
                      MIN_TOKEN_SIZE,
                      MAX_TOKEN_SIZE
                    );
                    const isActive =
                      cellsForSize(selectedToken.size, tabletop.grid.size) === cells;
                    return (
                      <Button
                        key={cells}
                        type="button"
                        variant="outline"
                        className={`property-button${isActive ? " is-active" : ""}`}
                        aria-pressed={isActive}
                        title={`${cells} × ${cells} células (${Math.round(targetSize)} px)`}
                        onClick={() =>
                          onPatchToken(selectedToken.id, { size: targetSize }, true)
                        }
                      >
                        {cells}×{cells}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <Label className="range-field">
                <span>
                  <b>Rotação</b>
                  <output>{Math.round(selectedToken.rotation)}°</output>
                </span>
                <Slider
                  min={0}
                  max={359}
                  value={selectedToken.rotation}
                  onValueChange={(value) =>
                    onPatchToken(
                      selectedToken.id,
                      { rotation: typeof value === "number" ? value : value[0] },
                      false
                    )
                  }
                />
              </Label>
              <div className="field">
                <span>Espelhamento</span>
                <div className="mirror-actions">
                  <Button
                    type="button"
                    variant="outline"
                    className={`property-button${selectedToken.mirrorX ? " is-active" : ""}`}
                    aria-pressed={selectedToken.mirrorX}
                    onClick={() =>
                      onPatchToken(
                        selectedToken.id,
                        { mirrorX: !selectedToken.mirrorX },
                        true
                      )
                    }
                  >
                    <b aria-hidden="true">↔</b>
                    Horizontal
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className={`property-button${selectedToken.mirrorY ? " is-active" : ""}`}
                    aria-pressed={selectedToken.mirrorY}
                    onClick={() =>
                      onPatchToken(
                        selectedToken.id,
                        { mirrorY: !selectedToken.mirrorY },
                        true
                      )
                    }
                  >
                    <b aria-hidden="true">↕</b>
                    Vertical
                  </Button>
                </div>
              </div>

              <div className="field">
                <span>Direção que encara</span>
                <div className="token-facing-dial">
                  {FACING_DIRECTIONS.map(({ degrees, label, glyph, column, row }) => {
                    const isActive =
                      degrees === null
                        ? typeof selectedToken.facing !== "number"
                        : selectedToken.facing === degrees;
                    return (
                      <Button
                        key={label}
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className={`token-facing-button${isActive ? " is-active" : ""}`}
                        style={{ gridColumn: column, gridRow: row }}
                        aria-label={label}
                        aria-pressed={isActive}
                        title={label}
                        onClick={() =>
                          onPatchToken(
                            selectedToken.id,
                            { facing: degrees ?? undefined },
                            true
                          )
                        }
                      >
                        <b aria-hidden="true">{glyph}</b>
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="coordinate-row">
                <Label className="field">
                  <span>X</span>
                  <Input
                    type="number"
                    min="0"
                    max={tabletop.world.width}
                    value={Math.round(selectedToken.x)}
                    onChange={(event) =>
                      onPatchToken(
                        selectedToken.id,
                        {
                          x: clamp(
                            Number(event.target.value),
                            0,
                            tabletop.world.width
                          ),
                        },
                        false
                      )
                    }
                  />
                </Label>
                <Label className="field">
                  <span>Y</span>
                  <Input
                    type="number"
                    min="0"
                    max={tabletop.world.height}
                    value={Math.round(selectedToken.y)}
                    onChange={(event) =>
                      onPatchToken(
                        selectedToken.id,
                        {
                          y: clamp(
                            Number(event.target.value),
                            0,
                            tabletop.world.height
                          ),
                        },
                        false
                      )
                    }
                  />
                </Label>
              </div>
            </section>

            <section className="inspector-section">
              <div className="section-heading">
                <div>
                  <strong>Ordem na mesa</strong>
                  <p>Posicione entre outros tokens e objetos.</p>
                </div>
              </div>
              <div className="mirror-actions">
                <Button
                  type="button"
                  variant="outline"
                  className="property-button"
                  onClick={onMoveTokenBackward}
                >
                  Enviar para trás
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="property-button"
                  onClick={onMoveTokenForward}
                >
                  Trazer para frente
                </Button>
              </div>
            </section>

            <section className="inspector-section compact">
              <label className="flex items-center justify-between p-2 rounded-lg bg-surface-sunken border border-border/30 cursor-pointer">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground">Visível na apresentação</span>
                  <span className="text-[10px] text-muted-foreground">O mestre ainda vê tokens ocultos.</span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedToken.visible}
                  className="w-4 h-4 rounded border-border text-brand focus:ring-brand"
                  onChange={(e) => onPatchToken(selectedToken.id, { visible: e.target.checked }, true)}
                />
              </label>

              <label className="flex items-center justify-between p-2 rounded-lg bg-surface-sunken border border-border/30 cursor-pointer mt-1">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground">Travar posição</span>
                  <span className="text-[10px] text-muted-foreground">Evita movimentos acidentais no mapa.</span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedToken.locked}
                  className="w-4 h-4 rounded border-border text-brand focus:ring-brand"
                  onChange={(e) => onPatchToken(selectedToken.id, { locked: e.target.checked }, true)}
                />
              </label>

              <label className="flex items-center justify-between p-2 rounded-lg bg-surface-sunken border border-border/30 cursor-pointer mt-1">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground">Mostrar nome</span>
                  <span className="text-[10px] text-muted-foreground">Exibe a legenda abaixo do token.</span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedToken.showLabel}
                  className="w-4 h-4 rounded border-border text-brand focus:ring-brand"
                  onChange={(e) => onPatchToken(selectedToken.id, { showLabel: e.target.checked }, true)}
                />
              </label>
            </section>
          </>
        )}

        {activeTab === "conditions" && (
          <section className="inspector-section p-3">
            <ConditionPicker
              selectedConditions={selectedToken.conditions || []}
              onChangeConditions={(conditions) =>
                onPatchToken(selectedToken.id, { conditions }, true)
              }
            />
          </section>
        )}

        {activeTab === "variants" && (
          <section className="inspector-section p-3">
            <div className="field">
              <div className="field-heading">
                <span>Variantes de imagem</span>
                <small>
                  {selectedToken.variants.length}/{MAX_TOKEN_IMAGE_VARIANTS}
                </small>
              </div>
              <div className="token-variants">
                {selectedToken.variants.map((variantUrl, index) => (
                  <div key={index} className="token-variant">
                    <Button
                      type="button"
                      variant="ghost"
                      className="token-variant-preview"
                      onClick={() => onApplyTokenVariant(index)}
                      aria-label={`Aplicar variante ${index + 1}`}
                      title={`Aplicar variante ${index + 1}`}
                    >
                      <img src={variantUrl} alt="" />
                      <kbd>{index + 1}</kbd>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-xs"
                      className="token-variant-remove"
                      onClick={() => onRemoveTokenVariant(index)}
                      aria-label={`Remover variante ${index + 1}`}
                      title={`Remover variante ${index + 1}`}
                    >
                      <CloseIcon size={12} />
                    </Button>
                  </div>
                ))}
                {selectedToken.variants.length < MAX_TOKEN_IMAGE_VARIANTS && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="token-variant-add"
                    onClick={onAddTokenVariant}
                    aria-label="Adicionar variante de imagem"
                  >
                    <PlusIcon size={18} />
                    <span>Adicionar</span>
                  </Button>
                )}
              </div>
              <small className="field-hint variant-hint mt-2 block">
                Use as teclas de 1 a 9 para aplicar uma variante rapidamente quando o token estiver selecionado.
              </small>
            </div>
          </section>
        )}
      </ScrollArea>

      <div className="inspector-footer token-inspector-actions">
        <Button
          type="button"
          variant="outline"
          className="secondary-button"
          onClick={onDuplicateToken}
        >
          <DuplicateIcon size={16} />
          Duplicar
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="secondary-button danger"
          onClick={onDeleteToken}
        >
          <TrashIcon size={16} />
          Excluir
        </Button>
      </div>
    </aside>
  );
}
