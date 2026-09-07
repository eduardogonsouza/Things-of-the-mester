import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CheckIcon,
  CloseIcon,
  FootprintsIcon,
  GridIcon,
  ImageIcon,
  MoonIcon,
  PlusIcon,
  RefreshIcon,
  SunIcon,
  TrashIcon,
} from "./Icons";
import { NIGHT_DARKNESS } from "../model";
import type {
  BackgroundSettings,
  GridSettings,
  SceneLighting,
  TabletopDocument,
} from "../model";

const MAX_IMAGE_FILE_SIZE_MB = 10;

const BACKGROUND_PRESETS = [
  { name: "Ardósia Escura", color: "#111722" },
  { name: "Vazio Cósmico", color: "#06090e" },
  { name: "Masmorra de Pedra", color: "#1e2430" },
  { name: "Cripta Antiga", color: "#2d3436" },
  { name: "Pergaminho Arcano", color: "#202838" },
  { name: "Floresta Noturna", color: "#0d2018" },
];

const DARKNESS_PRESETS = [
  { name: "Noite Fria", color: "#050914" },
  { name: "Breu", color: "#000000" },
  { name: "Luar", color: "#0b1730" },
  { name: "Névoa Roxa", color: "#140b22" },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function ColorSwatchRow({
  presets,
  selected,
  onSelect,
  customLabel,
}: {
  presets: { name: string; color: string }[];
  selected: string;
  onSelect: (color: string) => void;
  customLabel: string;
}) {
  return (
    <div className="background-presets">
      {presets.map((preset) => (
        <Button
          key={preset.color}
          type="button"
          variant="ghost"
          size="icon-sm"
          style={{ backgroundColor: preset.color }}
          className={selected === preset.color ? "is-selected" : ""}
          aria-label={preset.name}
          title={preset.name}
          onClick={() => onSelect(preset.color)}
        >
          {selected === preset.color ? <CheckIcon size={13} /> : null}
        </Button>
      ))}
      <Label className="custom-background-color" title={customLabel}>
        <input
          type="color"
          value={selected}
          aria-label={customLabel}
          onChange={(event) => onSelect(event.target.value)}
        />
        <PlusIcon size={14} />
      </Label>
    </div>
  );
}

interface BackgroundInspectorProps {
  tabletop: TabletopDocument;
  onClose: () => void;
  onChooseBackground: () => void;
  onPatchBackground: (patch: Partial<BackgroundSettings>, commitToHistory: boolean) => void;
  onPatchGrid: (patch: Partial<GridSettings>, commitToHistory: boolean) => void;
  onPatchLighting: (patch: Partial<SceneLighting>, commitToHistory: boolean) => void;
  onToggleFogExploration: () => void;
}

export function BackgroundInspector({
  tabletop,
  onClose,
  onChooseBackground,
  onPatchBackground,
  onPatchGrid,
  onPatchLighting,
  onToggleFogExploration,
}: BackgroundInspectorProps) {
  const darknessPercent = Math.round(tabletop.lighting.darkness * 100);
  const hasImage = tabletop.background.imageDataUrl !== null;

  return (
    <aside className="inspector rise-in" aria-label="Configurações do fundo e grade">
      <div className="inspector-header">
        <div>
          <span className="eyebrow">CENÁRIO</span>
          <h2>Fundo & Grade</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="icon-button subtle"
          aria-label="Fechar configurações"
          onClick={onClose}
        >
          <CloseIcon size={16} />
        </Button>
      </div>

      <ScrollArea className="inspector-scroll">
        <section className="inspector-section">
          <div className="map-card">
            <button
              type="button"
              className={`map-preview${hasImage ? "" : " map-preview-empty"}`}
              onClick={onChooseBackground}
              aria-label={hasImage ? "Trocar mapa" : "Escolher mapa ou imagem"}
            >
              {hasImage ? (
                <>
                  <img src={tabletop.background.imageDataUrl!} alt="" />
                  <span className="map-preview-overlay">
                    <RefreshIcon size={15} />
                    Trocar mapa
                  </span>
                </>
              ) : (
                <>
                  <ImageIcon size={26} />
                  <strong>Escolher mapa ou imagem</strong>
                  <small>PNG, JPG, WebP ou GIF · até {MAX_IMAGE_FILE_SIZE_MB} MB</small>
                </>
              )}
            </button>

            {hasImage ? (
              <div className="map-card-footer">
                <span className="map-card-name" title={tabletop.background.imageName ?? undefined}>
                  {tabletop.background.imageName ?? "Imagem de fundo"}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="danger"
                  aria-label="Remover imagem do fundo"
                  onClick={() =>
                    onPatchBackground({ imageDataUrl: null, imageName: null }, true)
                  }
                >
                  <TrashIcon size={14} />
                </Button>
              </div>
            ) : null}
          </div>

          {hasImage ? (
            <div className="field mt-3">
              <span>Ajuste da imagem</span>
              <ToggleGroup
                className="segmented"
                value={[tabletop.background.fit]}
                onValueChange={(value) => {
                  const fit = value[0];
                  if (fit === "cover" || fit === "contain" || fit === "stretch") {
                    onPatchBackground({ fit }, true);
                  }
                }}
                variant="outline"
                spacing={0}
              >
                {(
                  [
                    ["cover", "Preencher"],
                    ["contain", "Encaixar"],
                    ["stretch", "Esticar"],
                  ] as const
                ).map(([fit, label]) => (
                  <ToggleGroupItem
                    key={fit}
                    value={fit}
                    className={tabletop.background.fit === fit ? "is-active" : ""}
                  >
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ) : null}
        </section>

        <section className="inspector-section">
          <div className="field">
            <span>Cor base do fundo</span>
            <ColorSwatchRow
              presets={BACKGROUND_PRESETS}
              selected={tabletop.background.color}
              customLabel="Cor de fundo personalizada"
              onSelect={(color) => onPatchBackground({ color }, true)}
            />
          </div>
        </section>

        <section className="inspector-section">
          <div className="section-heading">
            <div>
              <strong>Iluminação da Cena</strong>
              <p>Interruptor de dia e noite desta cena.</p>
            </div>
          </div>

          <div className="field">
            <span>Ambiente</span>
            <ToggleGroup
              className="segmented"
              value={[darknessPercent === 0 ? "day" : "night"]}
              onValueChange={(value) => {
                const preset = value[0];
                if (preset === "day") {
                  onPatchLighting({ darkness: 0 }, true);
                } else if (preset === "night") {
                  onPatchLighting({ darkness: NIGHT_DARKNESS }, true);
                }
              }}
              variant="outline"
              spacing={0}
            >
              <ToggleGroupItem
                value="day"
                className={darknessPercent === 0 ? "is-active" : ""}
              >
                <SunIcon size={15} />
                Dia
              </ToggleGroupItem>
              <ToggleGroupItem
                value="night"
                className={darknessPercent > 0 ? "is-active" : ""}
              >
                <MoonIcon size={15} />
                Noite
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <Label className="range-field">
            <span>
              <b>Escuridão</b>
              <output>{darknessPercent}%</output>
            </span>
            <Slider
              min={0}
              max={1}
              step={0.02}
              value={tabletop.lighting.darkness}
              onValueChange={(value) =>
                onPatchLighting(
                  { darkness: typeof value === "number" ? value : value[0] },
                  false,
                )
              }
            />
          </Label>

          {darknessPercent > 0 ? (
            <div className="field">
              <span>Cor da escuridão</span>
              <ColorSwatchRow
                presets={DARKNESS_PRESETS}
                selected={tabletop.lighting.color}
                customLabel="Cor de escuridão personalizada"
                onSelect={(color) => onPatchLighting({ color }, true)}
              />
              <small className="field-hint">
                O mestre enxerga a cena mais clara do que os jogadores.
              </small>
            </div>
          ) : null}
        </section>

        <section className="inspector-section">
          <div className="section-heading">
            <div>
              <strong>Névoa por Exploração</strong>
              <p>Áreas já vistas voltam em penumbra, não no breu.</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`mini-toggle${tabletop.fog.exploration ? " is-on" : ""}`}
              aria-label={
                tabletop.fog.exploration
                  ? "Desativar memória de exploração"
                  : "Ativar memória de exploração"
              }
              aria-pressed={tabletop.fog.exploration}
              onClick={onToggleFogExploration}
            >
              <FootprintsIcon size={17} />
            </Button>
          </div>
          <small className="field-hint">
            {tabletop.fog.exploration
              ? `${tabletop.fog.explored.length} ${
                  tabletop.fog.explored.length === 1
                    ? "área lembrada"
                    : "áreas lembradas"
                } nesta cena.`
              : "Enquanto desligada, ocultar uma área revelada a devolve ao breu total."}
          </small>
        </section>

        <section className="inspector-section">
          <div className="section-heading">
            <div>
              <strong>Grade de Combate</strong>
              <p>Referência visual e encaixe dos objetos.</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`mini-toggle${tabletop.grid.visible ? " is-on" : ""}`}
              aria-label={tabletop.grid.visible ? "Ocultar grade" : "Mostrar grade"}
              aria-pressed={tabletop.grid.visible}
              onClick={() => onPatchGrid({ visible: !tabletop.grid.visible }, true)}
            >
              <GridIcon size={17} />
            </Button>
          </div>

          <Label className="range-field">
            <span>
              <b>Tamanho da Célula</b>
              <output>{tabletop.grid.size} px</output>
            </span>
            <Slider
              min={20}
              max={120}
              step={5}
              value={tabletop.grid.size}
              onValueChange={(value) =>
                onPatchGrid(
                  { size: typeof value === "number" ? value : value[0] },
                  false
                )
              }
            />
          </Label>

          <Label className="field metric-scale-field">
            <span>Metros por célula</span>
            <div className="input-with-suffix">
              <Input
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                value={tabletop.grid.metersPerCell}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value) && value > 0) {
                    onPatchGrid({ metersPerCell: clamp(value, 0.1, 100) }, false);
                  }
                }}
              />
              <span>m</span>
            </div>
            <small className="field-hint">
              Define a escala usada pela trena e medição de área.
            </small>
          </Label>

          <Label className="range-field">
            <span>
              <b>Opacidade da Grade</b>
              <output>{Math.round(tabletop.grid.opacity * 100)}%</output>
            </span>
            <Slider
              min={0.04}
              max={0.7}
              step={0.02}
              value={tabletop.grid.opacity}
              onValueChange={(value) =>
                onPatchGrid(
                  { opacity: typeof value === "number" ? value : value[0] },
                  false
                )
              }
            />
          </Label>
        </section>
      </ScrollArea>
    </aside>
  );
}
