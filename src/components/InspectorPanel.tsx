import React from "react";
import { createEmptyInitiative } from "../model";
import type {
  TokenEntity,
  ObjectEntity,
  BackgroundSettings,
  GridSettings,
  SceneEffect,
  TabletopStackEntry,
  TokenLibraryItem,
  ObjectLibraryItem,
  SceneEffectType,
  TabletopDocument,
} from "../model";
import type { PanelType } from "./EditorToolbar";
import { TokenInspector } from "./TokenInspector";
import { ObjectInspector } from "./ObjectInspector";
import { BackgroundInspector } from "./BackgroundInspector";
import { TokenLibraryPanel } from "./TokenLibraryPanel";
import { ObjectLibraryPanel } from "./ObjectLibraryPanel";
import { EffectsPanel } from "./EffectsPanel";
import { LayersPanel } from "../editor/LayersPanel";
import {
  QuickDice,
  EMPTY_QUICK_DICE_STATE,
  type RollResult,
} from "./QuickDice";
import { InitiativeTracker } from "./InitiativeTracker";
import { NotesPanel } from "./NotesPanel";
import {
  DiceIcon,
  GridIcon,
  ImageIcon,
  LayersIcon,
  LibraryIcon,
  NotesIcon,
  SparklesIcon,
  SwordsIcon,
} from "./Icons";

interface TabDefinition {
  id: PanelType;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

export function InspectorPanel({
  activePanel,
  onSelectTab,
  onClose,
  tabletopDocument,
  selectedToken,
  selectedObject,
  selectedObjectDefinition = null,
  onPatchToken,
  onDuplicateToken,
  onDeleteToken,
  onUploadTokenImage,
  onPatchObject,
  onDuplicateObject,
  onDeleteObject,
  onChooseObjectImage,
  onMoveObjectBackward,
  onMoveObjectForward,
  background,
  grid,
  onPatchBackground,
  onPatchGrid,
  onUploadBackgroundImage,
  tokenLibrary = [],
  objectLibrary = [],
  selectedLibraryId = null,
  onSelectLibraryId,
  selectedObjectLibraryId = null,
  onSelectObjectLibraryId,
  onPlaceTokenFromLibrary,
  onCreateTokenLibraryItem,
  onPatchTokenLibraryItem,
  onDeleteTokenLibraryItem,
  onChooseLibraryTokenImage,
  onChooseLibraryTokenVariant,
  onPlaceObjectFromLibrary,
  onCreateObjectLibraryItem,
  onPatchObjectLibraryItem,
  onDeleteObjectLibraryItem,
  onChooseLibraryObjectImage,
  effects = [],
  positioningEffectId = null,
  onAddEffect,
  onPatchEffect,
  onRemoveEffect,
  onPositionEffect,
  stackEntries = [],
  onSelectStackEntry,
  onPatchStackEntry,
  onReorderStackEntry,
  sceneTokens = [],
  onFocusToken,
  activeSceneName = "",
  sceneNotes = "",
  onChangeNotes,
  onDiceRoll,
  className,
}: {
  activePanel: PanelType;
  onSelectTab: (tab: PanelType) => void;
  onClose: () => void;
  tabletopDocument?: TabletopDocument;
  selectedToken: TokenEntity | null;
  selectedObject: ObjectEntity | null;
  selectedObjectDefinition?: ObjectLibraryItem | null;
  onPatchToken?: (patch: Partial<TokenEntity>) => void;
  onDuplicateToken?: () => void;
  onDeleteToken?: () => void;
  onUploadTokenImage?: (file: File) => void;
  onPatchObject?: (objectId: string, patch: Partial<ObjectEntity>, recordHistory?: boolean) => void;
  onDuplicateObject?: () => void;
  onDeleteObject?: () => void;
  onChooseObjectImage?: () => void;
  onMoveObjectBackward?: () => void;
  onMoveObjectForward?: () => void;
  background: BackgroundSettings;
  grid: GridSettings;
  onPatchBackground: (patch: Partial<BackgroundSettings>) => void;
  onPatchGrid: (patch: Partial<GridSettings>) => void;
  onUploadBackgroundImage?: (file: File) => void;
  tokenLibrary?: TokenLibraryItem[];
  objectLibrary?: ObjectLibraryItem[];
  selectedLibraryId?: string | null;
  onSelectLibraryId?: (id: string) => void;
  selectedObjectLibraryId?: string | null;
  onSelectObjectLibraryId?: (id: string) => void;
  onPlaceTokenFromLibrary?: (id: string) => void;
  onCreateTokenLibraryItem?: () => void;
  onPatchTokenLibraryItem?: (id: string, patch: Partial<TokenLibraryItem>) => void;
  onDeleteTokenLibraryItem?: (id: string) => void;
  onChooseLibraryTokenImage?: (id: string) => void;
  onChooseLibraryTokenVariant?: (id: string) => void;
  onPlaceObjectFromLibrary?: (id: string) => void;
  onCreateObjectLibraryItem?: () => void;
  onPatchObjectLibraryItem?: (id: string, patch: Partial<ObjectLibraryItem>) => void;
  onDeleteObjectLibraryItem?: (id: string) => void;
  onChooseLibraryObjectImage?: (id: string) => void;
  effects?: SceneEffect[];
  positioningEffectId?: string | null;
  onAddEffect?: (type: SceneEffectType) => void;
  onPatchEffect?: (id: string, patch: Partial<SceneEffect>, recordHistory?: boolean) => void;
  onRemoveEffect?: (id: string) => void;
  onPositionEffect?: (id: string) => void;
  stackEntries?: TabletopStackEntry[];
  onSelectStackEntry?: (kind: "token" | "object", id: string) => void;
  onPatchStackEntry?: (kind: "token" | "object", id: string, patch: { visible?: boolean; locked?: boolean }) => void;
  onReorderStackEntry?: (sourceKey: string, targetKey: string) => void;
  sceneTokens?: TokenEntity[];
  onFocusToken?: (tokenId: string) => void;
  activeSceneName?: string;
  sceneNotes?: string;
  onChangeNotes?: (notes: string) => void;
  onDiceRoll?: (result: RollResult) => void;
  className?: string;
}) {
  const [quickDiceState, setQuickDiceState] = React.useState(
    EMPTY_QUICK_DICE_STATE,
  );
  const [initiativeState, setInitiativeState] = React.useState(
    createEmptyInitiative,
  );

  if (!activePanel && !selectedToken && !selectedObject) return null;

  const tabs: TabDefinition[] = [
    { id: "library", label: "Tokens", icon: <LibraryIcon size={14} />, badge: tokenLibrary.length },
    { id: "object-library", label: "Objetos", icon: <ImageIcon size={14} /> },
    { id: "background", label: "Fundo", icon: <GridIcon size={14} /> },
    { id: "effects", label: "Efeitos", icon: <SparklesIcon size={14} /> },
    { id: "layers", label: "Camadas", icon: <LayersIcon size={14} /> },
    { id: "dice", label: "Dados", icon: <DiceIcon size={14} /> },
    { id: "initiative", label: "Iniciativa", icon: <SwordsIcon size={14} /> },
    { id: "notes", label: "Notas", icon: <NotesIcon size={14} /> },
  ];

  return (
    <div className={`inspector-container ${className || ""}`}>
      <div className="inspector-tab-nav">
        <button
          type="button"
          className={`inspector-tab-btn ${!activePanel && (selectedToken || selectedObject) ? "is-active" : ""}`}
          onClick={() => onSelectTab(null)}
          title="Propriedades do item selecionado"
        >
          <span>Propriedades</span>
        </button>

        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`inspector-tab-btn ${activePanel === tab.id ? "is-active" : ""}`}
            onClick={() => onSelectTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {Boolean(tab.badge) && <span className="inspector-tab-badge">{tab.badge}</span>}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {activePanel === "library" && (
          <TokenLibraryPanel
            items={tokenLibrary}
            selectedId={selectedLibraryId}
            onSelect={(id) => onSelectLibraryId?.(id)}
            onCreate={() => onCreateTokenLibraryItem?.()}
            onPatch={(id, patch) => onPatchTokenLibraryItem?.(id, patch)}
            onPlace={(id) => onPlaceTokenFromLibrary?.(id)}
            onDelete={(id) => onDeleteTokenLibraryItem?.(id)}
            onChooseImage={(id) => onChooseLibraryTokenImage?.(id)}
            onChooseVariant={(id) => onChooseLibraryTokenVariant?.(id)}
            onClose={onClose}
          />
        )}

        {activePanel === "object-library" && (
          <ObjectLibraryPanel
            items={objectLibrary}
            selectedId={selectedObjectLibraryId}
            onSelect={(id) => onSelectObjectLibraryId?.(id)}
            onCreate={() => onCreateObjectLibraryItem?.()}
            onPatch={(id, patch) => onPatchObjectLibraryItem?.(id, patch)}
            onPlace={(id) => onPlaceObjectFromLibrary?.(id)}
            onDelete={(id) => onDeleteObjectLibraryItem?.(id)}
            onChooseImage={(id) => onChooseLibraryObjectImage?.(id)}
            onClose={onClose}
          />
        )}

        {activePanel === "background" && tabletopDocument && (
          <BackgroundInspector
            tabletop={tabletopDocument}
            onClose={onClose}
            onChooseBackground={() => {}}
            onPatchBackground={(patch) => onPatchBackground(patch)}
            onPatchGrid={(patch) => onPatchGrid(patch)}
          />
        )}

        {activePanel === "effects" && (
          <EffectsPanel
            effects={effects}
            positioningEffectId={positioningEffectId}
            onAdd={(type) => onAddEffect?.(type)}
            onPatch={(id, patch, rec) => onPatchEffect?.(id, patch, rec)}
            onRemove={(id) => onRemoveEffect?.(id)}
            onPosition={(id) => onPositionEffect?.(id)}
            onClose={onClose}
          />
        )}

        {activePanel === "layers" && (
          <LayersPanel
            entries={stackEntries}
            selectedTokenId={selectedToken?.id || null}
            selectedObjectId={selectedObject?.id || null}
            onSelect={(kind, id) => onSelectStackEntry?.(kind, id)}
            onPatch={(kind, id, patch) => onPatchStackEntry?.(kind, id, patch)}
            onReorder={(src, tgt) => onReorderStackEntry?.(src, tgt)}
            onClose={onClose}
          />
        )}

        {activePanel === "dice" && (
          <QuickDice
            state={quickDiceState}
            onStateChange={setQuickDiceState}
            onRollComplete={onDiceRoll}
          />
        )}

        {activePanel === "initiative" && (
          <InitiativeTracker
            tokens={sceneTokens}
            state={initiativeState}
            onStateChange={setInitiativeState}
            onFocusToken={onFocusToken}
          />
        )}

        {activePanel === "notes" && (
          <NotesPanel
            sceneName={activeSceneName}
            notes={sceneNotes}
            onChange={(n) => onChangeNotes?.(n)}
          />
        )}

        {!activePanel && selectedToken && tabletopDocument && onPatchToken && (
          <TokenInspector
            tabletop={tabletopDocument}
            selectedToken={selectedToken}
            onClose={onClose}
            onPatchToken={(id, patch) => onPatchToken(patch)}
            onDuplicateToken={() => onDuplicateToken?.()}
            onDeleteToken={() => onDeleteToken?.()}
            onMoveTokenBackward={() => {}}
            onMoveTokenForward={() => {}}
            onSaveToken={() => {}}
            onStashToken={() => {}}
            onChooseTokenImage={() => {}}
            onAddTokenVariant={() => {}}
            onRemoveTokenVariant={() => {}}
            onApplyTokenVariant={() => {}}
            onRemoveTokenImage={() => {}}
          />
        )}

        {!activePanel && !selectedToken && selectedObject && tabletopDocument && onPatchObject && (
          <ObjectInspector
            tabletop={tabletopDocument}
            object={selectedObject}
            definition={selectedObjectDefinition}
            onPatch={onPatchObject}
            onDuplicate={() => onDuplicateObject?.()}
            onDelete={() => onDeleteObject?.()}
            onChooseImage={() => onChooseObjectImage?.()}
            onMoveBackward={() => onMoveObjectBackward?.()}
            onMoveForward={() => onMoveObjectForward?.()}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}
