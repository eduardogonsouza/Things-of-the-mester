import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import {
  CheckIcon,
  BrushIcon,
  ChevronIcon,
  CloseIcon,
  CursorIcon,
  DownloadIcon,
  DuplicateIcon,
  EraserIcon,
  EyeClosedIcon,
  EyeIcon,
  EyeOffIcon,
  EllipseIcon,
  FocusIcon,
  FolderOpenIcon,
  GridIcon,
  HandIcon,
  ImageIcon,
  LibraryIcon,
  LockIcon,
  LogoMark,
  MinusIcon,
  MeasureAreaIcon,
  MeasureIcon,
  MoreIcon,
  PlusIcon,
  PresentIcon,
  RectangleIcon,
  RedoIcon,
  TokenIcon,
  TrashIcon,
  UndoIcon,
  UnlockIcon,
  UploadIcon,
} from "./components/Icons";
import { TokenLibraryPanel } from "./components/TokenLibraryPanel";
import {
  TabletopStage,
  type Viewport,
} from "./components/TabletopStage";
import {
  clamp,
  createBlankScene,
  createId,
  createInitialDocument,
  normalizeImportedDocument,
  projectScene,
  snapValue,
  syncActiveScene,
  type Point,
  type FogShape,
  type TabletopDocument,
  type TabletopScene,
  type TokenEntity,
  type TokenLibraryItem,
  type Tool,
} from "./model";
import {
  downloadJson,
  readImageFile,
  readJsonFile,
  safeFileName,
} from "./files";
import { clearSavedDocument, loadDocument, saveDocument } from "./storage";
import { PlayerView } from "./PlayerView";
import {
  createLiveSyncChannel,
  type LiveStateMessage,
  type LiveSyncMessage,
  type LiveTokenMoveMessage,
} from "./liveSync";

type SidePanel = "background" | "library" | null;
type SaveStatus = "loading" | "saved" | "saving" | "error";
type ToastTone = "neutral" | "success" | "error";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToolButtonProps {
  active?: boolean;
  label: string;
  shortcut?: string;
  icon: ReactNode;
  onClick: () => void;
}

interface InspectorProps {
  tabletop: TabletopDocument;
  selectedToken: TokenEntity | null;
  panel: SidePanel;
  onClose: () => void;
  onPatchToken: (
    tokenId: string,
    patch: Partial<TokenEntity>,
    recordHistory?: boolean,
  ) => void;
  onDuplicateToken: () => void;
  onDeleteToken: () => void;
  onSaveToken: () => void;
  onStashToken: () => void;
  onChooseTokenImage: () => void;
  onAddTokenVariant: () => void;
  onRemoveTokenVariant: (index: number) => void;
  onApplyTokenVariant: (index: number) => void;
  onRemoveTokenImage: () => void;
  onChooseBackground: () => void;
  onPatchBackground: (
    patch: Partial<TabletopDocument["background"]>,
    recordHistory?: boolean,
  ) => void;
  onPatchGrid: (
    patch: Partial<TabletopDocument["grid"]>,
    recordHistory?: boolean,
  ) => void;
}

const TOKEN_COLORS = [
  "#ee6b5f",
  "#f3a94b",
  "#65c18c",
  "#54a8d8",
  "#8278e5",
  "#d56db1",
];

const BACKGROUND_PRESETS = [
  { name: "Carvão", color: "#171b24" },
  { name: "Pergaminho", color: "#6b5a3e" },
  { name: "Floresta", color: "#1f3a32" },
  { name: "Oceano", color: "#17364a" },
  { name: "Vinho", color: "#44212a" },
];

const MAX_HISTORY = 60;

function libraryItemFromToken(
  token: TokenEntity,
  id = createId("library-token"),
): TokenLibraryItem {
  return {
    id,
    name: token.name,
    imageDataUrl: token.imageDataUrl,
    variants: [...token.variants],
    color: token.color,
    frame: token.frame,
    opacity: token.opacity,
    defaultSize: token.size,
    rotation: token.rotation,
    mirrorX: token.mirrorX,
    mirrorY: token.mirrorY,
    showLabel: token.showLabel,
  };
}

function duplicateSceneSnapshot(
  scene: TabletopScene,
  name: string,
): TabletopScene {
  return {
    ...scene,
    id: createId("scene"),
    name,
    world: { ...scene.world },
    background: { ...scene.background },
    grid: { ...scene.grid },
    tokens: scene.tokens.map((token) => ({
      ...token,
      variants: [...token.variants],
      id: createId("token"),
    })),
    fog: {
      ...scene.fog,
      strokes: scene.fog.strokes.map((stroke) => ({
        ...stroke,
        id: createId("fog"),
        points: stroke.points.map((point) => ({ ...point })),
      })),
    },
  };
}

function ToolButton({
  active = false,
  label,
  shortcut,
  icon,
  onClick,
}: ToolButtonProps) {
  return (
    <button
      type="button"
      className={`tool-button${active ? " is-active" : ""}`}
      aria-label={`${label}${shortcut ? ` (${shortcut})` : ""}`}
      aria-pressed={active}
      data-tooltip={shortcut ? `${label} · ${shortcut}` : label}
      onClick={onClick}
    >
      {icon}
      <span className="mobile-tool-label">{label}</span>
    </button>
  );
}

function Toggle({
  checked,
  label,
  description,
  onChange,
}: {
  checked: boolean;
  label: string;
  description?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="toggle-row"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span>
        <strong>{label}</strong>
        {description ? <small>{description}</small> : null}
      </span>
      <span className={`switch${checked ? " is-on" : ""}`} aria-hidden="true">
        <span />
      </span>
    </button>
  );
}

function Inspector({
  tabletop,
  selectedToken,
  panel,
  onClose,
  onPatchToken,
  onDuplicateToken,
  onDeleteToken,
  onSaveToken,
  onStashToken,
  onChooseTokenImage,
  onAddTokenVariant,
  onRemoveTokenVariant,
  onApplyTokenVariant,
  onRemoveTokenImage,
  onChooseBackground,
  onPatchBackground,
  onPatchGrid,
}: InspectorProps) {
  if (!selectedToken && panel !== "background") {
    return null;
  }

  if (selectedToken) {
    return (
      <aside className="inspector" aria-label="Propriedades do token">
        <div className="inspector-header">
          <div>
            <span className="eyebrow">TOKEN SELECIONADO</span>
            <h2>{selectedToken.name}</h2>
          </div>
          <button
            type="button"
            className="icon-button subtle"
            aria-label="Fechar propriedades"
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="inspector-scroll">
          <section className="inspector-section token-visual-row">
            <button
              type="button"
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
            </button>
            <div>
              <strong>Aparência</strong>
              <p>Use uma imagem ou mantenha o marcador por iniciais.</p>
              {selectedToken.imageDataUrl ? (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={onRemoveTokenImage}
                >
                  Remover imagem
                </button>
              ) : (
                <button
                  type="button"
                  className="text-button"
                  onClick={onChooseTokenImage}
                >
                  Escolher imagem
                </button>
              )}
            </div>
          </section>

          <section className="inspector-section">
            <div className="field">
              <span>Variantes de Imagem</span>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "4px" }}>
                <button
                  type="button"
                  className={`token-preview`}
                  style={{ width: 40, height: 40, padding: 0, borderRadius: "50%", border: "2px solid var(--border-strong)" }}
                  onClick={() => selectedToken.imageDataUrl && patchToken(selectedToken.id, { imageDataUrl: selectedToken.imageDataUrl })}
                  title="Imagem Base"
                >
                  {selectedToken.imageDataUrl ? (
                    <img src={selectedToken.imageDataUrl} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
                  ) : (
                    <span style={{ fontSize: 14 }}>Base</span>
                  )}
                </button>
                {selectedToken.variants.map((variantUrl, index) => (
                  <div key={index} style={{ position: "relative" }}>
                    <button
                      type="button"
                      className="token-preview"
                      style={{ width: 40, height: 40, padding: 0, borderRadius: "50%" }}
                      onClick={() => onApplyTokenVariant(index)}
                      title={`Variante ${index + 1} (Tecla ${index + 1})`}
                    >
                      <img src={variantUrl} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
                    </button>
                    <button
                      type="button"
                      style={{ position: "absolute", top: -4, right: -4, width: 16, height: 16, borderRadius: "50%", background: "var(--danger)", color: "#fff", display: "grid", placeItems: "center" }}
                      onClick={() => onRemoveTokenVariant(index)}
                      title="Remover variante"
                    >
                      <CloseIcon size={12} />
                    </button>
                  </div>
                ))}
                {selectedToken.variants.length < 9 && (
                  <button
                    type="button"
                    className="icon-button"
                    style={{ width: 40, height: 40, borderRadius: "50%", border: "1px dashed var(--border-strong)" }}
                    onClick={onAddTokenVariant}
                    title="Adicionar Variante"
                  >
                    <PlusIcon size={18} />
                  </button>
                )}
              </div>
              <small className="field-hint" style={{ marginTop: "6px" }}>Selecione o token e aperte 1, 2, 3... para trocar as variantes rapidamente.</small>
            </div>
          </section>

          <section className="inspector-section">
            <label className="field">
              <span>Nome</span>
              <input
                type="text"
                value={selectedToken.name}
                maxLength={48}
                onChange={(event) =>
                  onPatchToken(
                    selectedToken.id,
                    { name: event.target.value || "Token" },
                    false,
                  )
                }
              />
            </label>

            <div className="field">
              <span>Cor</span>
              <div className="swatch-list">
                {TOKEN_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`color-swatch${
                      selectedToken.color === color ? " is-selected" : ""
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Usar cor ${color}`}
                    onClick={() =>
                      onPatchToken(selectedToken.id, { color }, true)
                    }
                  >
                    {selectedToken.color === color ? (
                      <CheckIcon size={13} />
                    ) : null}
                  </button>
                ))}
                <label className="color-swatch custom-color" title="Cor personalizada">
                  <input
                    type="color"
                    value={selectedToken.color}
                    aria-label="Cor personalizada"
                    onChange={(event) =>
                      onPatchToken(
                        selectedToken.id,
                        { color: event.target.value },
                        false,
                      )
                    }
                  />
                  <PlusIcon size={14} />
                </label>
              </div>
            </div>

            <div className="field">
              <span>Recorte e fundo</span>
              <div className="token-frame-options">
                {(
                  [
                    ["circle", "Circular"],
                    ["square", "Quadrado"],
                    ["none", "Transparente"],
                  ] as const
                ).map(([frame, label]) => (
                  <button
                    key={frame}
                    type="button"
                    className={`token-frame-option${
                      selectedToken.frame === frame ? " is-active" : ""
                    }`}
                    aria-pressed={selectedToken.frame === frame}
                    onClick={() =>
                      onPatchToken(selectedToken.id, { frame }, true)
                    }
                  >
                    <i className={`frame-preview ${frame}`} aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
              {selectedToken.frame === "none" &&
              !selectedToken.imageDataUrl ? (
                <small className="field-hint">
                  Adicione uma imagem PNG ou WebP para usar o fundo transparente.
                </small>
              ) : null}
            </div>
          </section>

          <section className="inspector-section">
            <label className="range-field">
              <span>
                <b>Opacidade</b>
                <output>{Math.round(selectedToken.opacity * 100)}%</output>
              </span>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={selectedToken.opacity}
                onChange={(event) =>
                  onPatchToken(
                    selectedToken.id,
                    { opacity: Number(event.target.value) },
                    false,
                  )
                }
              />
            </label>
            <label className="range-field">
              <span>
                <b>Tamanho</b>
                <output>{Math.round(selectedToken.size)} px</output>
              </span>
              <input
                type="range"
                min="24"
                max="240"
                step="2"
                value={selectedToken.size}
                onChange={(event) =>
                  onPatchToken(
                    selectedToken.id,
                    { size: Number(event.target.value) },
                    false,
                  )
                }
              />
            </label>
            <label className="range-field">
              <span>
                <b>Rotação</b>
                <output>{Math.round(selectedToken.rotation)}°</output>
              </span>
              <input
                type="range"
                min="0"
                max="359"
                value={selectedToken.rotation}
                onChange={(event) =>
                  onPatchToken(
                    selectedToken.id,
                    { rotation: Number(event.target.value) },
                    false,
                  )
                }
              />
            </label>
            <div className="field">
              <span>Espelhamento</span>
              <div className="mirror-actions">
                <button
                  type="button"
                  className={`property-button${
                    selectedToken.mirrorX ? " is-active" : ""
                  }`}
                  aria-pressed={selectedToken.mirrorX}
                  onClick={() =>
                    onPatchToken(
                      selectedToken.id,
                      { mirrorX: !selectedToken.mirrorX },
                      true,
                    )
                  }
                >
                  <b aria-hidden="true">↔</b>
                  Horizontal
                </button>
                <button
                  type="button"
                  className={`property-button${
                    selectedToken.mirrorY ? " is-active" : ""
                  }`}
                  aria-pressed={selectedToken.mirrorY}
                  onClick={() =>
                    onPatchToken(
                      selectedToken.id,
                      { mirrorY: !selectedToken.mirrorY },
                      true,
                    )
                  }
                >
                  <b aria-hidden="true">↕</b>
                  Vertical
                </button>
              </div>
            </div>
            <div className="coordinate-row">
              <label className="field">
                <span>X</span>
                <input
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
                          tabletop.world.width,
                        ),
                      },
                      false,
                    )
                  }
                />
              </label>
              <label className="field">
                <span>Y</span>
                <input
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
                          tabletop.world.height,
                        ),
                      },
                      false,
                    )
                  }
                />
              </label>
            </div>
          </section>

          <section className="inspector-section compact">
            <Toggle
              checked={selectedToken.visible}
              label="Visível na apresentação"
              description="O mestre ainda vê tokens ocultos."
              onChange={(visible) =>
                onPatchToken(selectedToken.id, { visible }, true)
              }
            />
            <Toggle
              checked={selectedToken.locked}
              label="Travar posição"
              description="Evita movimentos acidentais."
              onChange={(locked) =>
                onPatchToken(selectedToken.id, { locked }, true)
              }
            />
            <Toggle
              checked={selectedToken.showLabel}
              label="Mostrar nome"
              description="Exibe a legenda abaixo do token."
              onChange={(showLabel) =>
                onPatchToken(selectedToken.id, { showLabel }, true)
              }
            />
          </section>
        </div>

        <div className="inspector-footer token-inspector-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onSaveToken}
          >
            <LibraryIcon size={17} />
            Guardar
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={onStashToken}
          >
            <EyeOffIcon size={17} />
            Retirar da tela
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={onDuplicateToken}
          >
            <DuplicateIcon size={17} />
            Duplicar
          </button>
          <button
            type="button"
            className="secondary-button danger"
            onClick={onDeleteToken}
          >
            <TrashIcon size={17} />
            Excluir
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="inspector" aria-label="Configurações do fundo">
      <div className="inspector-header">
        <div>
          <span className="eyebrow">CENÁRIO</span>
          <h2>Fundo da mesa</h2>
        </div>
        <button
          type="button"
          className="icon-button subtle"
          aria-label="Fechar configurações"
          onClick={onClose}
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="inspector-scroll">
        <section className="inspector-section">
          <button
            type="button"
            className="upload-card"
            onClick={onChooseBackground}
          >
            {tabletop.background.imageDataUrl ? (
              <img src={tabletop.background.imageDataUrl} alt="" />
            ) : (
              <span className="upload-card-icon">
                <ImageIcon size={25} />
              </span>
            )}
            <span>
              <strong>
                {tabletop.background.imageName ?? "Escolher mapa ou imagem"}
              </strong>
              <small>PNG, JPG, WebP ou GIF · até 15 MB</small>
            </span>
            <UploadIcon size={18} />
          </button>

          {tabletop.background.imageDataUrl ? (
            <>
              <div className="field">
                <span>Ajuste da imagem</span>
                <div className="segmented">
                  {(
                    [
                      ["cover", "Preencher"],
                      ["contain", "Encaixar"],
                      ["stretch", "Esticar"],
                    ] as const
                  ).map(([fit, label]) => (
                    <button
                      key={fit}
                      type="button"
                      className={
                        tabletop.background.fit === fit ? "is-active" : ""
                      }
                      onClick={() => onPatchBackground({ fit }, true)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="text-button danger"
                onClick={() =>
                  onPatchBackground(
                    { imageDataUrl: null, imageName: null },
                    true,
                  )
                }
              >
                Remover imagem do fundo
              </button>
            </>
          ) : null}
        </section>

        <section className="inspector-section">
          <div className="field">
            <span>Cor base</span>
            <div className="background-presets">
              {BACKGROUND_PRESETS.map((preset) => (
                <button
                  key={preset.color}
                  type="button"
                  style={{ backgroundColor: preset.color }}
                  className={
                    tabletop.background.color === preset.color
                      ? "is-selected"
                      : ""
                  }
                  aria-label={preset.name}
                  title={preset.name}
                  onClick={() =>
                    onPatchBackground({ color: preset.color }, true)
                  }
                >
                  {tabletop.background.color === preset.color ? (
                    <CheckIcon size={14} />
                  ) : null}
                </button>
              ))}
              <label className="custom-background-color" title="Cor personalizada">
                <input
                  type="color"
                  value={tabletop.background.color}
                  aria-label="Cor de fundo personalizada"
                  onChange={(event) =>
                    onPatchBackground(
                      { color: event.target.value },
                      false,
                    )
                  }
                />
                <PlusIcon size={15} />
              </label>
            </div>
          </div>
        </section>

        <section className="inspector-section">
          <div className="section-heading">
            <div>
              <strong>Grade</strong>
              <p>Referência visual e encaixe dos tokens.</p>
            </div>
            <button
              type="button"
              className={`mini-toggle${tabletop.grid.visible ? " is-on" : ""}`}
              aria-label={tabletop.grid.visible ? "Ocultar grade" : "Mostrar grade"}
              aria-pressed={tabletop.grid.visible}
              onClick={() =>
                onPatchGrid({ visible: !tabletop.grid.visible }, true)
              }
            >
              <GridIcon size={17} />
            </button>
          </div>
          <label className="range-field">
            <span>
              <b>Tamanho</b>
              <output>{tabletop.grid.size} px</output>
            </span>
            <input
              type="range"
              min="20"
              max="120"
              step="5"
              value={tabletop.grid.size}
              onChange={(event) =>
                onPatchGrid(
                  { size: Number(event.target.value) },
                  false,
                )
              }
            />
          </label>
          <label className="field metric-scale-field">
            <span>Metros por célula</span>
            <div className="input-with-suffix">
              <input
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                value={tabletop.grid.metersPerCell}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value) && value > 0) {
                    onPatchGrid(
                      { metersPerCell: clamp(value, 0.1, 100) },
                      false,
                    );
                  }
                }}
              />
              <span>m</span>
            </div>
            <small className="field-hint">
              Define a escala usada pela trena e pela medição de área.
            </small>
          </label>
          <label className="range-field">
            <span>
              <b>Opacidade</b>
              <output>{Math.round(tabletop.grid.opacity * 100)}%</output>
            </span>
            <input
              type="range"
              min="0.04"
              max="0.7"
              step="0.02"
              value={tabletop.grid.opacity}
              onChange={(event) =>
                onPatchGrid(
                  { opacity: Number(event.target.value) },
                  false,
                )
              }
            />
          </label>
          <Toggle
            checked={tabletop.grid.snap}
            label="Encaixar tokens"
            description="Alinha o centro do token ao mover."
            onChange={(snap) => onPatchGrid({ snap }, true)}
          />
        </section>
      </div>
    </aside>
  );
}

function EditorApp() {
  const initialDocument = useMemo(() => createInitialDocument(), []);
  const [tabletop, setTabletop] = useState<TabletopDocument>(initialDocument);
  const tabletopRef = useRef(tabletop);
  const pastRef = useRef<TabletopDocument[]>([]);
  const futureRef = useRef<TabletopDocument[]>([]);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
  const [tool, setTool] = useState<Tool>("select");
  const [spacePanning, setSpacePanning] = useState(false);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(null);
  const [panel, setPanel] = useState<SidePanel>(null);
  const [brushSize, setBrushSize] = useState(120);
  const [fogShape, setFogShape] = useState<FogShape>("brush");
  const [viewport, setViewport] = useState<Viewport>({
    x: 0,
    y: 0,
    scale: 1,
  });
  const [syncViewport, setSyncViewport] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [presentation, setPresentation] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const backgroundInputRef = useRef<HTMLInputElement | null>(null);
  const tokenInputRef = useRef<HTMLInputElement | null>(null);
  const variantInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const libraryImageTargetRef = useRef<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const appRef = useRef<HTMLDivElement | null>(null);
  const liveChannelRef = useRef<BroadcastChannel | null>(null);
  const tokenMoveFrameRef = useRef<number | null>(null);
  const pendingTokenMoveRef = useRef<LiveTokenMoveMessage | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "neutral") => {
      setToast({ id: Date.now(), message, tone });
    },
    [],
  );

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const channel = createLiveSyncChannel();
    liveChannelRef.current = channel;

    if (channel) {
      channel.onmessage = (event: MessageEvent<LiveSyncMessage>) => {
        if (event.data?.type !== "ready") {
          return;
        }

        const message: LiveStateMessage = {
          type: "state",
          document: tabletopRef.current,
        };
        channel.postMessage(message);
      };
    }

    return () => {
      if (tokenMoveFrameRef.current !== null) {
        window.cancelAnimationFrame(tokenMoveFrameRef.current);
        tokenMoveFrameRef.current = null;
      }
      pendingTokenMoveRef.current = null;
      if (channel) {
        channel.onmessage = null;
        channel.close();
      }
      liveChannelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (syncViewport && liveChannelRef.current) {
      liveChannelRef.current.postMessage({
        type: "viewport",
        x: viewport.x,
        y: viewport.y,
        scale: viewport.scale,
      });
    }
  }, [syncViewport, liveChannelRef, viewport]);

  useEffect(() => {
    let active = true;

    void loadDocument()
      .then((saved) => {
        if (!active) {
          return;
        }

        if (saved) {
          tabletopRef.current = saved;
          setTabletop(saved);
        }
        setHydrated(true);
        setSaveStatus("saved");
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setHydrated(true);
        setSaveStatus("error");
        showToast("Não foi possível abrir o salvamento local.", "error");
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    setSaveStatus("saving");
    const timer = window.setTimeout(() => {
      void saveDocument(tabletop)
        .then(() => setSaveStatus("saved"))
        .catch(() => {
          setSaveStatus("error");
          showToast("O navegador não conseguiu salvar a mesa.", "error");
        });
    }, 450);

    return () => window.clearTimeout(timer);
  }, [hydrated, showToast, tabletop]);

  useEffect(() => {
    if (!hydrated || !liveChannelRef.current) {
      return;
    }

    const message: LiveStateMessage = {
      type: "state",
      document: tabletop,
    };
    liveChannelRef.current.postMessage(message);
  }, [hydrated, tabletop]);

  const applyChange = useCallback(
    (
      updater: (current: TabletopDocument) => TabletopDocument,
      recordHistory = true,
    ) => {
      const current = tabletopRef.current;
      const candidate = updater(current);
      if (candidate === current) {
        return;
      }

      const next = syncActiveScene({
        ...candidate,
        updatedAt: new Date().toISOString(),
      });

      if (recordHistory) {
        pastRef.current = [...pastRef.current, current].slice(-MAX_HISTORY);
        futureRef.current = [];
      }

      tabletopRef.current = next;
      setTabletop(next);
      setHistoryRevision((value) => value + 1);
    },
    [],
  );

  const undo = useCallback(() => {
    const previous = pastRef.current.at(-1);
    if (!previous) {
      return;
    }

    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [tabletopRef.current, ...futureRef.current].slice(
      0,
      MAX_HISTORY,
    );
    tabletopRef.current = previous;
    setTabletop(previous);
    setSelectedTokenId(null);
    setHistoryRevision((value) => value + 1);
  }, []);

  const redo = useCallback(() => {
    const next = futureRef.current[0];
    if (!next) {
      return;
    }

    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current, tabletopRef.current].slice(
      -MAX_HISTORY,
    );
    tabletopRef.current = next;
    setTabletop(next);
    setSelectedTokenId(null);
    setHistoryRevision((value) => value + 1);
  }, []);

  const selectTool = useCallback((nextTool: Tool) => {
    setTool(nextTool);
    setMoreOpen(false);
    if (nextTool !== "select") {
      setSelectedTokenId(null);
    }
    if (nextTool !== "select") {
      setPanel(null);
    }
  }, []);

  const addToken = useCallback(
    (point?: Point) => {
      const current = tabletopRef.current;
      const id = createId("token");
      const index = current.tokens.length;
      const gridSize = current.grid.size;
      const rawPoint = point ?? {
        x: current.world.width / 2,
        y: current.world.height / 2,
      };
      const token: TokenEntity = {
        id,
        libraryId: null,
        name: `Token ${index + 1}`,
        x: clamp(
          snapValue(rawPoint.x, gridSize, current.grid.snap),
          40,
          current.world.width - 40,
        ),
        y: clamp(
          snapValue(rawPoint.y, gridSize, current.grid.snap),
          40,
          current.world.height - 40,
        ),
        size: 80,
        rotation: 0,
        color: TOKEN_COLORS[index % TOKEN_COLORS.length],
        imageDataUrl: null,
        variants: [],
        visible: true,
        locked: false,
        opacity: 1,
        mirrorX: false,
        mirrorY: false,
        frame: "circle",
        showLabel: false,
      };

      applyChange((document) => ({
        ...document,
        tokens: [...document.tokens, token],
      }));
      setSelectedTokenId(id);
      setTool("select");
      setPanel(null);
    },
    [applyChange],
  );

  const patchToken = useCallback(
    (
      tokenId: string,
      patch: Partial<TokenEntity>,
      recordHistory = true,
    ) => {
      applyChange(
        (document) => ({
          ...document,
          tokens: document.tokens.map((token) =>
            token.id === tokenId ? { ...token, ...patch } : token,
          ),
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const previewTokenMove = useCallback(
    (tokenId: string, position: Pick<TokenEntity, "x" | "y">) => {
      pendingTokenMoveRef.current = {
        type: "token-move",
        tokenId,
        x: position.x,
        y: position.y,
      };

      if (tokenMoveFrameRef.current !== null) {
        return;
      }

      tokenMoveFrameRef.current = window.requestAnimationFrame(() => {
        tokenMoveFrameRef.current = null;
        const message = pendingTokenMoveRef.current;
        pendingTokenMoveRef.current = null;
        if (message && liveChannelRef.current) {
          liveChannelRef.current.postMessage(message);
        }
      });
    },
    [],
  );

  const selectedToken =
    tabletop.tokens.find((token) => token.id === selectedTokenId) ?? null;

  const duplicateSelectedToken = useCallback(() => {
    const selected = tabletopRef.current.tokens.find(
      (token) => token.id === selectedTokenId,
    );
    if (!selected) {
      return;
    }

    const id = createId("token");
    const duplicate: TokenEntity = {
      ...selected,
      id,
      name: `${selected.name} cópia`,
      x: clamp(
        selected.x + 35,
        selected.size / 2,
        tabletopRef.current.world.width - selected.size / 2,
      ),
      y: clamp(
        selected.y + 35,
        selected.size / 2,
        tabletopRef.current.world.height - selected.size / 2,
      ),
      locked: false,
    };

    applyChange((document) => ({
      ...document,
      tokens: [...document.tokens, duplicate],
    }));
    setSelectedTokenId(id);
    showToast("Token duplicado.", "success");
  }, [applyChange, selectedTokenId, showToast]);

  const deleteSelectedToken = useCallback(() => {
    if (!selectedTokenId) {
      return;
    }

    applyChange((document) => ({
      ...document,
      tokens: document.tokens.filter((token) => token.id !== selectedTokenId),
    }));
    setSelectedTokenId(null);
    showToast("Token removido.");
  }, [applyChange, selectedTokenId, showToast]);

  const switchScene = useCallback(
    (sceneId: string) => {
      if (sceneId === tabletopRef.current.activeSceneId) {
        return;
      }

      applyChange((document) => projectScene(document, sceneId), false);
      setSelectedTokenId(null);
      setPanel(null);
      setTool("select");
      setFitRequest((value) => value + 1);
    },
    [applyChange],
  );

  const addScene = useCallback(() => {
    const scene = createBlankScene(
      `Cena ${tabletopRef.current.scenes.length + 1}`,
    );

    applyChange((document) => {
      const synced = syncActiveScene(document);
      return projectScene(
        { ...synced, scenes: [...synced.scenes, scene] },
        scene.id,
      );
    });
    setSelectedTokenId(null);
    setPanel(null);
    setTool("select");
    setFitRequest((value) => value + 1);
    showToast(`${scene.name} criada.`, "success");
  }, [applyChange, showToast]);

  const duplicateActiveScene = useCallback(() => {
    const current = syncActiveScene(tabletopRef.current);
    const source = current.scenes.find(
      (scene) => scene.id === current.activeSceneId,
    );
    if (!source) {
      return;
    }

    const duplicate = duplicateSceneSnapshot(source, `${source.name} cópia`);
    applyChange((document) => {
      const synced = syncActiveScene(document);
      return projectScene(
        { ...synced, scenes: [...synced.scenes, duplicate] },
        duplicate.id,
      );
    });
    setSelectedTokenId(null);
    setPanel(null);
    setTool("select");
    setFitRequest((value) => value + 1);
    showToast("Cena duplicada.", "success");
  }, [applyChange, showToast]);

  const renameScene = useCallback(
    (sceneId: string, name: string) => {
      applyChange(
        (document) => ({
          ...document,
          scenes: document.scenes.map((scene) =>
            scene.id === sceneId
              ? { ...scene, name: name.slice(0, 48) }
              : scene,
          ),
        }),
        false,
      );
    },
    [applyChange],
  );

  const deleteScene = useCallback(
    (sceneId: string) => {
      const current = syncActiveScene(tabletopRef.current);
      if (current.scenes.length <= 1) {
        showToast("A mesa precisa ter pelo menos uma cena.");
        return;
      }

      const index = current.scenes.findIndex((scene) => scene.id === sceneId);
      const scene = current.scenes[index];
      if (
        !scene ||
        !window.confirm(`Fechar a cena “${scene.name || "Sem nome"}”?`)
      ) {
        return;
      }

      const remaining = current.scenes.filter((item) => item.id !== sceneId);
      const target = remaining[Math.max(0, index - 1)] ?? remaining[0];
      applyChange((document) => {
        const synced = syncActiveScene(document);
        return projectScene(
          {
            ...synced,
            scenes: synced.scenes.filter((item) => item.id !== sceneId),
          },
          target.id,
        );
      });
      setSelectedTokenId(null);
      setPanel(null);
      setTool("select");
      setFitRequest((value) => value + 1);
      showToast("Cena fechada.");
    },
    [applyChange, showToast],
  );

  const createLibraryToken = useCallback(() => {
    const current = tabletopRef.current;
    const item: TokenLibraryItem = {
      id: createId("library-token"),
      name: `Token ${current.tokenLibrary.length + 1}`,
      imageDataUrl: null,
      variants: [],
      color: TOKEN_COLORS[current.tokenLibrary.length % TOKEN_COLORS.length],
      frame: "circle",
      opacity: 1,
      defaultSize: 80,
      rotation: 0,
      mirrorX: false,
      mirrorY: false,
      showLabel: false,
    };

    applyChange((document) => ({
      ...document,
      tokenLibrary: [...document.tokenLibrary, item],
    }));
    setSelectedLibraryId(item.id);
    setPanel("library");
    setSelectedTokenId(null);
    showToast("Token criado na biblioteca.", "success");
  }, [applyChange, showToast]);

  const patchLibraryToken = useCallback(
    (itemId: string, patch: Partial<TokenLibraryItem>) => {
      applyChange(
        (document) => ({
          ...document,
          tokenLibrary: document.tokenLibrary.map((item) =>
            item.id === itemId ? { ...item, ...patch } : item,
          ),
        }),
        false,
      );
    },
    [applyChange],
  );

  const placeLibraryToken = useCallback(
    (itemId: string) => {
      const current = tabletopRef.current;
      const item = current.tokenLibrary.find((entry) => entry.id === itemId);
      if (!item) {
        return;
      }

      const id = createId("token");
      const offset = (current.tokens.length % 6) * 18;
      const token: TokenEntity = {
        id,
        libraryId: item.id,
        name: item.name || "Token",
        x: clamp(
          snapValue(
            current.world.width / 2 + offset,
            current.grid.size,
            current.grid.snap,
          ),
          item.defaultSize / 2,
          current.world.width - item.defaultSize / 2,
        ),
        y: clamp(
          snapValue(
            current.world.height / 2 + offset,
            current.grid.size,
            current.grid.snap,
          ),
          item.defaultSize / 2,
          current.world.height - item.defaultSize / 2,
        ),
        size: item.defaultSize,
        rotation: item.rotation,
        color: item.color,
        imageDataUrl: item.imageDataUrl,
        variants: item.variants ? [...item.variants] : [],
        visible: true,
        locked: false,
        opacity: item.opacity,
        mirrorX: item.mirrorX,
        mirrorY: item.mirrorY,
        frame: item.frame,
        showLabel: item.showLabel,
      };

      applyChange((document) => ({
        ...document,
        tokens: [...document.tokens, token],
      }));
      setSelectedTokenId(id);
      setPanel(null);
      setTool("select");
      showToast(`${token.name} colocado na cena.`, "success");
    },
    [applyChange, showToast],
  );

  const saveSelectedTokenToLibrary = useCallback(() => {
    const token = tabletopRef.current.tokens.find(
      (item) => item.id === selectedTokenId,
    );
    if (!token) {
      return;
    }

    const existing = token.libraryId
      ? tabletopRef.current.tokenLibrary.find(
          (item) => item.id === token.libraryId,
        )
      : null;
    const item = libraryItemFromToken(token, existing?.id);

    applyChange((document) => ({
      ...document,
      tokenLibrary: existing
        ? document.tokenLibrary.map((entry) =>
            entry.id === existing.id ? item : entry,
          )
        : [...document.tokenLibrary, item],
      tokens: document.tokens.map((entry) =>
        entry.id === token.id ? { ...entry, libraryId: item.id } : entry,
      ),
    }));
    setSelectedLibraryId(item.id);
    showToast(
      existing ? "Token salvo na biblioteca." : "Token adicionado à biblioteca.",
      "success",
    );
  }, [applyChange, selectedTokenId, showToast]);

  const stashSelectedToken = useCallback(() => {
    const token = tabletopRef.current.tokens.find(
      (item) => item.id === selectedTokenId,
    );
    if (!token) {
      return;
    }

    const existing = token.libraryId
      ? tabletopRef.current.tokenLibrary.find(
          (item) => item.id === token.libraryId,
        )
      : null;
    const item = libraryItemFromToken(token, existing?.id);

    applyChange((document) => ({
      ...document,
      tokenLibrary: existing
        ? document.tokenLibrary.map((entry) =>
            entry.id === existing.id ? item : entry,
          )
        : [...document.tokenLibrary, item],
      tokens: document.tokens.filter((entry) => entry.id !== token.id),
    }));
    setSelectedTokenId(null);
    setSelectedLibraryId(item.id);
    setPanel("library");
    showToast("Token guardado e retirado da cena.", "success");
  }, [applyChange, selectedTokenId, showToast]);

  const deleteLibraryToken = useCallback(
    (itemId: string) => {
      const item = tabletopRef.current.tokenLibrary.find(
        (entry) => entry.id === itemId,
      );
      if (!item || !window.confirm(`Excluir “${item.name || "Token"}” da biblioteca?`)) {
        return;
      }

      const clearReference = (token: TokenEntity): TokenEntity =>
        token.libraryId === itemId ? { ...token, libraryId: null } : token;

      applyChange((document) => ({
        ...document,
        tokenLibrary: document.tokenLibrary.filter(
          (entry) => entry.id !== itemId,
        ),
        tokens: document.tokens.map(clearReference),
        scenes: document.scenes.map((scene) => ({
          ...scene,
          tokens: scene.tokens.map(clearReference),
        })),
      }));
      setSelectedLibraryId((currentId) =>
        currentId === itemId ? null : currentId,
      );
      showToast("Token excluído da biblioteca.");
    },
    [applyChange, showToast],
  );

  const patchBackground = useCallback(
    (
      patch: Partial<TabletopDocument["background"]>,
      recordHistory = true,
    ) => {
      applyChange(
        (document) => ({
          ...document,
          background: { ...document.background, ...patch },
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const patchGrid = useCallback(
    (patch: Partial<TabletopDocument["grid"]>, recordHistory = true) => {
      applyChange(
        (document) => ({
          ...document,
          grid: { ...document.grid, ...patch },
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const handleBackgroundFile = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await readImageFile(file);
        patchBackground(
          {
            imageDataUrl: dataUrl,
            imageName: file.name,
          },
          true,
        );
        setPanel("background");
        setFitRequest((value) => value + 1);
        showToast("Fundo atualizado.", "success");
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "Não foi possível abrir a imagem.",
          "error",
        );
      }
    },
    [patchBackground, showToast],
  );

  const handleTokenImageFile = useCallback(
    async (file: File) => {
      if (!selectedTokenId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file);
        patchToken(selectedTokenId, { imageDataUrl: dataUrl }, true);
        showToast("Imagem do token atualizada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "Não foi possível abrir a imagem.",
          "error",
        );
      }
    },
    [patchToken, selectedTokenId, showToast],
  );

  const handleVariantImageFile = useCallback(
    async (file: File) => {
      if (!selectedTokenId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file);
        const token = tabletop.tokens.find((t) => t.id === selectedTokenId);
        if (token) {
          patchToken(selectedTokenId, { variants: [...token.variants, dataUrl] }, true);
          showToast("Variante adicionada.", "success");
        }
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "Não foi possível abrir a imagem.",
          "error",
        );
      }
    },
    [patchToken, selectedTokenId, showToast, tabletop.tokens],
  );

  const handleLibraryImageFile = useCallback(
    async (file: File) => {
      const itemId = libraryImageTargetRef.current;
      if (!itemId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file);
        patchLibraryToken(itemId, { imageDataUrl: dataUrl });
        showToast("Imagem da biblioteca atualizada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível abrir a imagem.",
          "error",
        );
      } finally {
        libraryImageTargetRef.current = null;
      }
    },
    [patchLibraryToken, showToast],
  );

  const exportTabletop = useCallback(() => {
    downloadJson(safeFileName(tabletopRef.current.title), tabletopRef.current);
    setMoreOpen(false);
    showToast("Arquivo da mesa exportado.", "success");
  }, [showToast]);

  const importTabletop = useCallback(
    async (file: File) => {
      try {
        const raw = await readJsonFile(file);
        if (
          typeof raw !== "object" ||
          raw === null ||
          !("version" in raw) ||
          (raw as { version?: unknown }).version !== 1
        ) {
          throw new Error("Este arquivo não é uma mesa compatível.");
        }

        const imported = normalizeImportedDocument(raw);
        applyChange(() => imported, true);
        setSelectedTokenId(null);
        setPanel(null);
        setFitRequest((value) => value + 1);
        setMoreOpen(false);
        showToast("Mesa importada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "Não foi possível importar a mesa.",
          "error",
        );
      }
    },
    [applyChange, showToast],
  );

  const resetTabletop = useCallback(() => {
    if (
      !window.confirm(
        "Criar uma mesa vazia? O estado atual ainda poderá ser recuperado com Desfazer.",
      )
    ) {
      return;
    }

    applyChange(() => createInitialDocument(), true);
    setSelectedTokenId(null);
    setPanel(null);
    setTool("select");
    setFitRequest((value) => value + 1);
    setMoreOpen(false);
    void clearSavedDocument();
    showToast("Nova mesa criada.");
  }, [applyChange, showToast],);

  const openPlayerView = useCallback(() => {
    setMoreOpen(false);
    const playerUrl = new URL(window.location.href);
    playerUrl.searchParams.set("view", "players");
    playerUrl.hash = "";

    const playerWindow = window.open(
      playerUrl.toString(),
      "mester-player-view",
      "popup,width=1280,height=720",
    );

    if (!playerWindow) {
      showToast(
        "O navegador bloqueou a nova janela. Permita pop-ups para abrir a tela dos jogadores.",
        "error",
      );
      return;
    }

    playerWindow.focus();
    window.setTimeout(() => {
      const channel = liveChannelRef.current;
      if (!channel) {
        return;
      }
      const message: LiveStateMessage = {
        type: "state",
        document: tabletopRef.current,
      };
      channel.postMessage(message);
    }, 250);
    showToast("Tela dos jogadores aberta.", "success");
  }, [showToast]);

  const togglePresentation = useCallback(() => {
    if (presentation) {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      }
      setPresentation(false);
      setFitRequest((value) => value + 1);
      return;
    }

    setSelectedTokenId(null);
    setPanel(null);
    setMoreOpen(false);
    setPresentation(true);
    setFitRequest((value) => value + 1);
    const element = appRef.current;
    if (element?.requestFullscreen) {
      void element.requestFullscreen().catch(() => undefined);
    }
  }, [presentation]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && presentation) {
        setPresentation(false);
        setFitRequest((value) => value + 1);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [presentation]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) {
        if (event.key === "Escape") {
          (event.target as HTMLElement).blur();
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }

      if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        setSpacePanning(true);
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        selectedTokenId
      ) {
        event.preventDefault();
        deleteSelectedToken();
        return;
      }

      if (event.key === "Escape") {
        if (presentation) {
          togglePresentation();
        } else {
          setSelectedTokenId(null);
          setPanel(null);
          setMoreOpen(false);
          setTool("select");
        }
        return;
      }

      const shortcut = event.key.toLowerCase();
      const tools: Record<string, Tool> = {
        v: "select",
        h: "pan",
        t: "token",
        f: "fog-hide",
        r: "fog-reveal",
        m: "measure",
        a: "measure-area",
      };
      if (tools[shortcut] && !presentation) {
        event.preventDefault();
        selectTool(tools[shortcut]);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        setSpacePanning(false);
      }
    };
    const handleWindowBlur = () => setSpacePanning(false);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [
    deleteSelectedToken,
    presentation,
    redo,
    selectTool,
    selectedTokenId,
    togglePresentation,
    undo,
  ]);

  const zoomAroundCenter = useCallback((factor: number) => {
    setViewport((current) => {
      const scale = clamp(current.scale * factor, 0.15, 4);
      const center = {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      };
      const worldPoint = {
        x: (center.x - current.x) / current.scale,
        y: (center.y - current.y) / current.scale,
      };
      return {
        scale,
        x: center.x - worldPoint.x * scale,
        y: center.y - worldPoint.y * scale,
      };
    });
  }, []);

  const effectiveTool: Tool =
    presentation || spacePanning ? "pan" : tool;
  const hasContent =
    Boolean(tabletop.background.imageDataUrl) ||
    tabletop.tokens.length > 0 ||
    tabletop.fog.baseHidden ||
    tabletop.fog.strokes.length > 0;
  const canUndo = pastRef.current.length > 0;
  const canRedo = futureRef.current.length > 0;
  void historyRevision;

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }
      const num = parseInt(event.key, 10);
      if (num >= 1 && num <= 9 && selectedTokenId) {
        const token = tabletop.tokens.find((t) => t.id === selectedTokenId);
        if (token && token.variants.length >= num) {
          patchToken(selectedTokenId, { imageDataUrl: token.variants[num - 1] }, true);
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [selectedTokenId, tabletop.tokens, patchToken]);

  return (
    <div
      ref={appRef}
      className={`app-shell${presentation ? " is-presenting" : ""}`}
      onDragOver={(event) => {
        if (!presentation) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }
      }}
      onDrop={(event) => {
        if (presentation) {
          return;
        }
        event.preventDefault();
        const file = Array.from(event.dataTransfer.files).find((item) =>
          item.type.startsWith("image/"),
        );
        if (file) {
          void handleBackgroundFile(file);
        }
      }}
    >
      {!presentation ? (
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">
              <LogoMark size={23} />
            </span>
            <span className="brand-copy">
              <b>MESTER</b>
              <small>TABLETOP</small>
            </span>
          </div>

          <div className="document-title">
            <input
              aria-label="Nome da mesa"
              value={tabletop.title}
              maxLength={64}
              onChange={(event) =>
                applyChange(
                  (document) => ({
                    ...document,
                    title: event.target.value || "Nova mesa",
                  }),
                  false,
                )
              }
            />
            <span className={`save-state ${saveStatus}`}>
              <i />
              {saveStatus === "loading"
                ? "Abrindo"
                : saveStatus === "saving"
                  ? "Salvando"
                  : saveStatus === "error"
                    ? "Não salvo"
                    : "Salvo neste navegador"}
            </span>
          </div>

          <div className="topbar-actions">
            <div className="history-actions">
              <button
                type="button"
                className="icon-button"
                aria-label="Desfazer"
                title="Desfazer · Ctrl+Z"
                disabled={!canUndo}
                onClick={undo}
              >
                <UndoIcon size={18} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Refazer"
                title="Refazer · Ctrl+Y"
                disabled={!canRedo}
                onClick={redo}
              >
                <RedoIcon size={18} />
              </button>
            </div>

            <button
              type="button"
              className={`top-action${syncViewport ? " is-active" : ""}`}
              aria-pressed={syncViewport}
              onClick={() => setSyncViewport(!syncViewport)}
            >
              <FocusIcon size={17} />
              <span>Sincronizar Visão</span>
            </button>
            <button
              type="button"
              className="top-action players-button"
              onClick={openPlayerView}
            >
              <EyeIcon size={17} />
              <span>Jogadores</span>
            </button>
            <button
              type="button"
              className={`top-action${tabletop.grid.visible ? " is-active" : ""}`}
              aria-pressed={tabletop.grid.visible}
              onClick={() =>
                patchGrid({ visible: !tabletop.grid.visible }, true)
              }
            >
              <GridIcon size={17} />
              <span>Grade</span>
            </button>
            <button
              type="button"
              className="primary-button present-button"
              onClick={togglePresentation}
            >
              <PresentIcon size={17} />
              Apresentar
            </button>
            <div className="more-wrap">
              <button
                type="button"
                className={`icon-button${moreOpen ? " is-active" : ""}`}
                aria-label="Mais opções"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((value) => !value)}
              >
                <MoreIcon size={20} />
              </button>
              {moreOpen ? (
                <>
                  <button
                    type="button"
                    className="popover-backdrop"
                    aria-label="Fechar menu"
                    onClick={() => setMoreOpen(false)}
                  />
                  <div className="more-menu">
                    <button type="button" onClick={openPlayerView}>
                      <EyeIcon size={17} />
                      <span>
                        <b>Tela dos jogadores</b>
                        <small>Abrir em outra janela</small>
                      </span>
                    </button>
                    <button type="button" onClick={exportTabletop}>
                      <DownloadIcon size={17} />
                      <span>
                        <b>Exportar mesa</b>
                        <small>Baixar arquivo JSON</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                    >
                      <FolderOpenIcon size={17} />
                      <span>
                        <b>Importar mesa</b>
                        <small>Abrir arquivo JSON</small>
                      </span>
                    </button>
                    <hr />
                    <button type="button" className="danger" onClick={resetTabletop}>
                      <TrashIcon size={17} />
                      <span>
                        <b>Nova mesa vazia</b>
                        <small>Limpar o tabletop atual</small>
                      </span>
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>
      ) : null}

      <main className="workbench">
        {!presentation ? (
          <nav className="toolbar" aria-label="Ferramentas da mesa">
            <div className="tool-group">
              <ToolButton
                active={effectiveTool === "select" && !spacePanning}
                label="Selecionar"
                shortcut="V"
                icon={<CursorIcon />}
                onClick={() => selectTool("select")}
              />
              <ToolButton
                active={effectiveTool === "pan"}
                label="Mover"
                shortcut="H"
                icon={<HandIcon />}
                onClick={() => selectTool("pan")}
              />
            </div>
            <span className="tool-divider" />
            <div className="tool-group">
              <ToolButton
                active={tool === "token"}
                label="Token"
                shortcut="T"
                icon={<TokenIcon />}
                onClick={() => selectTool("token")}
              />
              <ToolButton
                active={tool === "fog-hide"}
                label="Ocultar"
                shortcut="F"
                icon={<EyeOffIcon />}
                onClick={() => selectTool("fog-hide")}
              />
              <ToolButton
                active={tool === "fog-reveal"}
                label="Revelar"
                shortcut="R"
                icon={<EraserIcon />}
                onClick={() => selectTool("fog-reveal")}
              />
            </div>
            <span className="tool-divider" />
            <div className="tool-group">
              <ToolButton
                active={tool === "measure"}
                label="Trena"
                shortcut="M"
                icon={<MeasureIcon />}
                onClick={() => selectTool("measure")}
              />
              <ToolButton
                active={tool === "measure-area"}
                label="Medir área"
                shortcut="A"
                icon={<MeasureAreaIcon />}
                onClick={() => selectTool("measure-area")}
              />
            </div>
            <span className="tool-divider" />
            <div className="tool-group">
              <ToolButton
                active={panel === "library"}
                label="Biblioteca"
                icon={<LibraryIcon />}
                onClick={() => {
                  setSelectedTokenId(null);
                  setPanel((current) =>
                    current === "library" ? null : "library",
                  );
                  setSelectedLibraryId((current) =>
                    current ?? tabletop.tokenLibrary[0]?.id ?? null,
                  );
                  setTool("select");
                }}
              />
              <ToolButton
                active={panel === "background"}
                label="Fundo"
                icon={<ImageIcon />}
                onClick={() => {
                  setSelectedTokenId(null);
                  setPanel((current) =>
                    current === "background" ? null : "background",
                  );
                  setTool("select");
                }}
              />
            </div>
          </nav>
        ) : null}

        <section className="canvas-area" aria-label="Mesa virtual">
          {!presentation ? (
            <nav className="scene-tabs" aria-label="Cenas da mesa">
              <div className="scene-tabs-scroll" role="tablist">
                {tabletop.scenes.map((scene, index) => {
                  const active = scene.id === tabletop.activeSceneId;
                  return (
                    <div
                      key={scene.id}
                      className={`scene-tab${active ? " is-active" : ""}`}
                      role="tab"
                      aria-selected={active}
                    >
                      {active ? (
                        <input
                          className="scene-tab-rename"
                          type="text"
                          value={scene.name}
                          maxLength={48}
                          aria-label={`Nome da cena ${index + 1}`}
                          onChange={(event) =>
                            renameScene(scene.id, event.target.value)
                          }
                          onBlur={(event) => {
                            if (!event.target.value.trim()) {
                              renameScene(scene.id, `Cena ${index + 1}`);
                            }
                          }}
                        />
                      ) : (
                        <button
                          type="button"
                          className="scene-tab-name"
                          title={scene.name}
                          onClick={() => switchScene(scene.id)}
                        >
                          {scene.name || `Cena ${index + 1}`}
                        </button>
                      )}
                      <div className="scene-tab-actions">
                        <button
                          type="button"
                          className="scene-close-button"
                          aria-label={`Fechar ${scene.name || `Cena ${index + 1}`}`}
                          disabled={tabletop.scenes.length <= 1}
                          onClick={() => deleteScene(scene.id)}
                        >
                          <CloseIcon size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="scene-tabs-actions">
                <button
                  type="button"
                  className="scene-duplicate-button"
                  aria-label="Duplicar cena ativa"
                  title="Duplicar cena ativa"
                  onClick={duplicateActiveScene}
                >
                  <DuplicateIcon size={16} />
                </button>
                <button
                  type="button"
                  className="scene-add-button"
                  aria-label="Adicionar cena"
                  title="Adicionar cena"
                  onClick={addScene}
                >
                  <PlusIcon size={17} />
                </button>
              </div>
            </nav>
          ) : null}

          <TabletopStage
            document={tabletop}
            tool={effectiveTool}
            brushSize={brushSize}
            fogShape={fogShape}
            selectedTokenId={selectedTokenId}
            presentation={presentation}
            viewport={viewport}
            fitRequest={fitRequest}
            onViewportChange={setViewport}
            onSelectToken={(tokenId) => {
              setSelectedTokenId(tokenId);
              if (tokenId) {
                setPanel(null);
              }
            }}
            onAddToken={addToken}
            onUpdateToken={(tokenId, patch) =>
              patchToken(tokenId, patch, true)
            }
            onPreviewToken={previewTokenMove}
            onAddFogStroke={(stroke) =>
              applyChange((document) => ({
                ...document,
                fog: {
                  ...document.fog,
                  strokes: [...document.fog.strokes, stroke],
                },
              }))
            }
          />

          {!presentation && !hasContent ? (
            <div className="empty-state">
              <div className="empty-illustration" aria-hidden="true">
                <span className="empty-grid" />
                <span className="empty-token one" />
                <span className="empty-token two" />
              </div>
              <span className="eyebrow">SUA MESA ESTÁ PRONTA</span>
              <h1>Comece pelo mapa</h1>
              <p>
                Arraste uma imagem para cá ou escolha um arquivo. Depois adicione
                tokens e pinte as áreas que devem ficar ocultas.
              </p>
              <div className="empty-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => backgroundInputRef.current?.click()}
                >
                  <UploadIcon size={17} />
                  Escolher mapa
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => addToken()}
                >
                  <PlusIcon size={17} />
                  Adicionar token
                </button>
              </div>
              <small>Também funciona soltando PNG, JPG, WebP ou GIF aqui.</small>
            </div>
          ) : null}

          {!presentation ? (
            <div className="zoom-controls" aria-label="Controles de zoom">
              <button
                type="button"
                aria-label="Diminuir zoom"
                onClick={() => zoomAroundCenter(1 / 1.18)}
              >
                <MinusIcon size={16} />
              </button>
              <button
                type="button"
                className="zoom-value"
                aria-label="Centralizar mesa"
                onClick={() => setFitRequest((value) => value + 1)}
              >
                {Math.round(viewport.scale * 100)}%
              </button>
              <button
                type="button"
                aria-label="Aumentar zoom"
                onClick={() => zoomAroundCenter(1.18)}
              >
                <PlusIcon size={16} />
              </button>
              <span />
              <button
                type="button"
                aria-label="Enquadrar mesa"
                title="Enquadrar mesa"
                onClick={() => setFitRequest((value) => value + 1)}
              >
                <FocusIcon size={16} />
              </button>
            </div>
          ) : null}

          {!presentation &&
          (tool === "fog-hide" || tool === "fog-reveal") ? (
            <div className="brush-control">
              <span
                className={`brush-mode ${
                  tool === "fog-hide" ? "hide" : "reveal"
                }`}
              >
                {tool === "fog-hide" ? (
                  <EyeOffIcon size={16} />
                ) : (
                  <EraserIcon size={16} />
                )}
                {tool === "fog-hide" ? "Ocultando" : "Revelando"}
              </span>
              <div className="fog-shape-switch" aria-label="Forma da névoa">
                {(
                  [
                    ["brush", "Pincel", <BrushIcon key="brush" size={16} />],
                    [
                      "rectangle",
                      "Retângulo",
                      <RectangleIcon key="rectangle" size={16} />,
                    ],
                    [
                      "ellipse",
                      "Círculo",
                      <EllipseIcon key="ellipse" size={16} />,
                    ],
                  ] as const
                ).map(([shape, label, icon]) => (
                  <button
                    key={shape}
                    type="button"
                    className={`fog-shape-button${
                      fogShape === shape ? " is-active" : ""
                    }`}
                    aria-label={label}
                    aria-pressed={fogShape === shape}
                    title={label}
                    onClick={() => setFogShape(shape)}
                  >
                    {icon}
                  </button>
                ))}
              </div>
              {fogShape === "brush" ? (
                <label>
                  <span
                    className="brush-preview"
                    style={{
                      width: clamp(brushSize / 5, 14, 42),
                      height: clamp(brushSize / 5, 14, 42),
                    }}
                  />
                  <input
                    type="range"
                    min="24"
                    max="360"
                    step="8"
                    aria-label="Tamanho do pincel"
                    value={brushSize}
                    onChange={(event) =>
                      setBrushSize(Number(event.target.value))
                    }
                  />
                  <output>{brushSize}px</output>
                </label>
              ) : (
                <span className="measurement-help">
                  {fogShape === "rectangle"
                    ? "Arraste para delimitar a área · Shift cria um quadrado"
                    : "Arraste para delimitar a área · Shift cria um círculo"}
                </span>
              )}
              <span className="brush-divider" />
              <button
                type="button"
                onClick={() =>
                  applyChange((document) => ({
                    ...document,
                    fog: { baseHidden: true, strokes: [] },
                  }))
                }
              >
                <EyeClosedIcon size={16} />
                Ocultar tudo
              </button>
              <button
                type="button"
                onClick={() =>
                  applyChange((document) => ({
                    ...document,
                    fog: { baseHidden: false, strokes: [] },
                  }))
                }
              >
                <EyeIcon size={16} />
                Limpar
              </button>
            </div>
          ) : null}

          {!presentation &&
          (tool === "measure" || tool === "measure-area") ? (
            <div className="brush-control measurement-control">
              <span className="brush-mode">
                {tool === "measure" ? (
                  <MeasureIcon size={16} />
                ) : (
                  <MeasureAreaIcon size={16} />
                )}
                {tool === "measure" ? "Trena" : "Medir área"}
              </span>
              <span className="measurement-help">
                {tool === "measure"
                  ? "Arraste entre dois pontos para medir a distância"
                  : "Arraste para medir largura, altura e área"}
              </span>
            </div>
          ) : null}

          {!presentation ? (
            <div className="canvas-status">
              <span>
                {effectiveTool === "select"
                  ? "Arraste um token · botão direito move a mesa"
                  : effectiveTool === "pan"
                    ? "Arraste a mesa · roda do mouse para zoom"
                    : effectiveTool === "token"
                      ? "Clique no mapa para criar um token"
                      : effectiveTool === "fog-hide"
                        ? fogShape === "brush"
                          ? "Pinte as áreas que devem ficar ocultas"
                          : "Arraste para ocultar uma área delimitada"
                        : effectiveTool === "fog-reveal"
                          ? fogShape === "brush"
                            ? "Pinte sobre a névoa para revelar"
                            : "Arraste para revelar uma área delimitada"
                          : effectiveTool === "measure"
                            ? "Arraste para medir a distância"
                            : "Arraste para medir uma área"}
              </span>
              <i />
              <span>
                {tabletop.tokens.length}{" "}
                {tabletop.tokens.length === 1 ? "token" : "tokens"}
              </span>
            </div>
          ) : null}

          {presentation ? (
            <button
              type="button"
              className="exit-presentation"
              onClick={togglePresentation}
            >
              <CloseIcon size={17} />
              Sair da apresentação
              <kbd>Esc</kbd>
            </button>
          ) : null}
        </section>

        {!presentation && panel === "library" ? (
          <TokenLibraryPanel
            items={tabletop.tokenLibrary}
            selectedId={selectedLibraryId}
            onSelect={setSelectedLibraryId}
            onClose={() => setPanel(null)}
            onCreate={createLibraryToken}
            onPatch={patchLibraryToken}
            onPlace={placeLibraryToken}
            onDelete={deleteLibraryToken}
            onChooseImage={(itemId) => {
              libraryImageTargetRef.current = itemId;
              setSelectedLibraryId(itemId);
              libraryInputRef.current?.click();
            }}
          />
        ) : !presentation ? (
          <Inspector
            tabletop={tabletop}
            selectedToken={selectedToken}
            panel={panel}
            onClose={() => {
              setPanel(null);
              setSelectedTokenId(null);
            }}
            onPatchToken={patchToken}
            onDuplicateToken={duplicateSelectedToken}
            onDeleteToken={deleteSelectedToken}
            onSaveToken={saveSelectedTokenToLibrary}
            onStashToken={stashSelectedToken}
            onChooseTokenImage={() => tokenInputRef.current?.click()}
            onAddTokenVariant={() => variantInputRef.current?.click()}
            onRemoveTokenVariant={(index) => {
              const token = tabletop.tokens.find((t) => t.id === selectedTokenId);
              if (token) {
                const newVariants = [...token.variants];
                newVariants.splice(index, 1);
                patchToken(token.id, { variants: newVariants }, true);
              }
            }}
            onApplyTokenVariant={(index) => {
              const token = tabletop.tokens.find((t) => t.id === selectedTokenId);
              if (token && token.variants[index]) {
                patchToken(token.id, { imageDataUrl: token.variants[index] }, true);
              }
            }}
            onRemoveTokenImage={() => {
              if (selectedTokenId) {
                patchToken(selectedTokenId, { imageDataUrl: null }, true);
              }
            }}
            onChooseBackground={() => backgroundInputRef.current?.click()}
            onPatchBackground={patchBackground}
            onPatchGrid={patchGrid}
          />
        ) : null}
      </main>

      <input
        ref={backgroundInputRef}
        className="visually-hidden"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleBackgroundFile(file);
          }
        }}
      />
      <input
        ref={tokenInputRef}
        className="visually-hidden"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleTokenImageFile(file);
          }
        }}
      />
      <input
        ref={variantInputRef}
        className="visually-hidden"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleVariantImageFile(file);
          }
        }}
      />
      <input
        ref={libraryInputRef}
        className="visually-hidden"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleLibraryImageFile(file);
          } else {
            libraryImageTargetRef.current = null;
          }
        }}
      />
      <input
        ref={importInputRef}
        className="visually-hidden"
        type="file"
        accept="application/json,.json"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void importTabletop(file);
          }
        }}
      />

      {toast ? (
        <div className={`toast ${toast.tone}`} role="status" key={toast.id}>
          {toast.tone === "success" ? <CheckIcon size={17} /> : null}
          {toast.tone === "error" ? <EyeOffIcon size={17} /> : null}
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}

export function App() {
  const playerView =
    new URLSearchParams(window.location.search).get("view") === "players";

  return playerView ? <PlayerView /> : <EditorApp />;
}
