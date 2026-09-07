import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { MAX_IMAGE_FILE_SIZE_MB } from "../assets/files";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  MAX_TOKEN_IMAGE_VARIANTS,
  type TokenLibraryItem,
} from "../model";
import {
  CloseIcon,
  FlameIcon,
  ImageIcon,
  PlusIcon,
  TokenIcon,
  TrashIcon,
  UploadIcon,
} from "./Icons";

export interface TokenLibraryPanelProps {
  items: TokenLibraryItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  onCreate: () => void;
  onPatch: (id: string, patch: Partial<TokenLibraryItem>) => void;
  onPlace: (id: string) => void;
  onDelete: (id: string) => void;
  onChooseImage: (id: string) => void;
  onChooseVariant: (id: string) => void;
  onOpenDossier?: (itemId: string) => void;
  remoteImageUrls?: Map<string, string>;
}

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? "")
      .join("")
      .toUpperCase() || "T"
  );
}

function TokenPreview({
  item,
  large = false,
  remoteImageUrl,
}: {
  item: TokenLibraryItem;
  large?: boolean;
  remoteImageUrl?: string;
}) {
  const image = item.imageDataUrl ?? remoteImageUrl ?? null;
  return (
    <span
      className={`library-token-preview frame-${item.frame}${
        large ? " is-large" : ""
      }`}
      style={{
        backgroundColor: item.color,
        opacity: item.opacity,
      }}
      aria-hidden="true"
    >
      {image ? (
        <img
          src={image}
          alt=""
          style={{
            transform: `scaleX(${item.mirrorX ? -1 : 1}) scaleY(${
              item.mirrorY ? -1 : 1
            })`,
          }}
        />
      ) : (
        <span>{initials(item.name)}</span>
      )}
    </span>
  );
}

function LibraryCard({
  item,
  selected,
  onSelect,
  onPlace,
  onOpenDossier,
  remoteImageUrl,
}: {
  item: TokenLibraryItem;
  selected: boolean;
  onSelect: (id: string) => void;
  onPlace: (id: string) => void;
  onOpenDossier?: (id: string) => void;
  remoteImageUrl?: string;
}) {
  return (
    <Card
      className={`library-card${selected ? " is-selected" : ""}`}
      data-token-id={item.id}
    >
      <Button
        type="button"
        variant="ghost"
        className="library-card-select"
        aria-pressed={selected}
        onClick={() => onSelect(item.id)}
      >
        <TokenPreview item={item} remoteImageUrl={remoteImageUrl} />
        <span className="library-card-name">{item.name}</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        className="library-card-place"
        aria-label={`Colocar ${item.name} na mesa`}
        title="Colocar na mesa"
        onClick={() => onPlace(item.id)}
      >
        <PlusIcon size={15} />
        <span>Colocar</span>
      </Button>
      {item.creatureId && onOpenDossier ? (
        <Button
          type="button"
          variant="ghost"
          className="library-card-sheet"
          aria-label={`Abrir a ficha de ${item.name}`}
          title="Abrir a ficha do bestiário"
          onClick={() => onOpenDossier(item.id)}
        >
          <FlameIcon size={14} />
          <span>Ficha</span>
        </Button>
      ) : null}
    </Card>
  );
}

export function TokenLibraryPanel({
  items,
  selectedId,
  onSelect,
  onClose,
  onCreate,
  onPatch,
  onPlace,
  onDelete,
  onChooseImage,
  onChooseVariant,
  onOpenDossier,
  remoteImageUrls,
}: TokenLibraryPanelProps) {
  const [query, setQuery] = useState("");
  const [columns, setColumns] = useState(2);
  const [activeView, setActiveView] = useState<"catalog" | "editor">("catalog");
  const catalogRef = useRef<HTMLElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const selectedItem = items.find((item) => item.id === selectedId) ?? null;
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");

    if (!normalizedQuery) {
      return items;
    }

    return items.filter((item) =>
      item.name.toLocaleLowerCase("pt-BR").includes(normalizedQuery),
    );
  }, [items, query]);

  useEffect(() => {
    const catalog = catalogRef.current;
    if (!catalog) {
      return;
    }

    const updateColumns = (width: number) => {
      setColumns(width >= 520 ? 3 : 2);
    };
    updateColumns(catalog.getBoundingClientRect().width);

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (typeof width === "number") {
        updateColumns(width);
      }
    });
    observer.observe(catalog);
    return () => observer.disconnect();
  }, [activeView]);

  const rowCount = Math.ceil(filteredItems.length / columns);
  const getRowKey = useCallback(
    (rowIndex: number) =>
      filteredItems[rowIndex * columns]?.id ?? `row-${rowIndex}`,
    [columns, filteredItems],
  );
  const rowVirtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollViewportRef.current,
    estimateSize: () => 146,
    getItemKey: getRowKey,
    gap: 10,
    overscan: 3,
  });
  const virtualRows = rowVirtualizer.getVirtualItems();

  useEffect(() => {
    rowVirtualizer.measure();
  }, [activeView, columns, filteredItems.length, rowVirtualizer]);

  useEffect(() => {
    rowVirtualizer.scrollToOffset(0);
  }, [query, rowVirtualizer]);

  useEffect(() => {
    if (activeView === "editor" && !selectedItem) {
      setActiveView("catalog");
    }
  }, [activeView, selectedItem]);

  const selectForEditing = useCallback(
    (id: string) => {
      onSelect(id);
      setActiveView("editor");
      scrollViewportRef.current?.scrollTo({ top: 0 });
    },
    [onSelect],
  );

  const createForEditing = useCallback(() => {
    onCreate();
    setActiveView("editor");
    scrollViewportRef.current?.scrollTo({ top: 0 });
  }, [onCreate]);

  return (
    <aside className="library-panel" aria-label="Biblioteca de tokens">
      <header className="library-header">
        <div className="library-heading">
          <span className="eyebrow">TOKENS</span>
          <div className="library-title-row">
            <h2>Biblioteca</h2>
            <span>
              {items.length} {items.length === 1 ? "item" : "itens"}
            </span>
          </div>
        </div>
        <div className="library-header-actions">
          <Button
            type="button"
            variant="outline"
            className="library-create secondary-button"
            onClick={createForEditing}
          >
            <PlusIcon size={16} />
            <span>Criar token</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="library-close icon-button subtle"
            aria-label="Fechar biblioteca"
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </Button>
        </div>
      </header>

      <ToggleGroup
        className="library-view-switch"
        aria-label="Seção da biblioteca"
        value={[activeView]}
        onValueChange={(value) => {
          const nextView = value[0];
          if (nextView === "catalog") {
            setActiveView("catalog");
          } else if (nextView === "editor" && selectedItem) {
            setActiveView("editor");
          }
        }}
        variant="outline"
        spacing={0}
      >
        <ToggleGroupItem value="catalog">Catálogo</ToggleGroupItem>
        <ToggleGroupItem value="editor" disabled={!selectedItem}>
          Editar
        </ToggleGroupItem>
      </ToggleGroup>

      {activeView === "catalog" ? (
        <div className="library-search">
          <Label>
            <span className="visually-hidden">Buscar tokens</span>
            <span className="library-search-symbol" aria-hidden="true">
              ⌕
            </span>
            <Input
              className="control"
              type="search"
              value={query}
              placeholder="Buscar token..."
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="library-clear-search"
                aria-label="Limpar busca"
                onClick={() => setQuery("")}
              >
                <CloseIcon size={14} />
              </Button>
            ) : null}
          </Label>
        </div>
      ) : null}

      <ScrollArea className="library-scroll" viewportRef={scrollViewportRef}>
        {activeView === "catalog" ? (
          <section
            ref={catalogRef}
            className="library-catalog"
            aria-label="Tokens salvos"
          >
            {filteredItems.length > 0 ? (
              <div
                className="library-grid library-grid-virtual"
                data-total-count={filteredItems.length}
                data-virtual-row-count={virtualRows.length}
                style={
                  {
                    height: `${rowVirtualizer.getTotalSize()}px`,
                    "--library-columns": columns,
                  } as CSSProperties
                }
              >
                {virtualRows.map((virtualRow) => {
                  const rowItems = filteredItems.slice(
                    virtualRow.index * columns,
                    virtualRow.index * columns + columns,
                  );

                  return (
                    <div
                      key={virtualRow.key}
                      ref={rowVirtualizer.measureElement}
                      className="library-virtual-row"
                      data-index={virtualRow.index}
                      style={{
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      {rowItems.map((item) => (
                        <LibraryCard
                          key={item.id}
                          item={item}
                          selected={item.id === selectedId}
                          onSelect={selectForEditing}
                          onPlace={onPlace}
                          onOpenDossier={onOpenDossier}
                          remoteImageUrl={remoteImageUrls?.get(item.id)}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="library-empty" role="status">
                <TokenIcon size={25} />
                <strong>
                  {items.length === 0
                    ? "Nenhum token salvo"
                    : "Nada encontrado"}
                </strong>
                <span>
                  {items.length === 0
                    ? "Crie um token para reutilizá-lo na mesa."
                    : "Tente buscar por outro nome."}
                </span>
                {items.length === 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="secondary-button"
                    onClick={createForEditing}
                  >
                    <PlusIcon size={16} />
                    Criar primeiro token
                  </Button>
                ) : null}
              </div>
            )}
          </section>
        ) : null}

        {activeView === "editor" && selectedItem ? (
          <section className="library-editor" aria-label="Editar token salvo">
            <div className="library-section-heading">
              <div>
                <span className="eyebrow">SELECIONADO</span>
                <h3>Editar token</h3>
              </div>
              <span className="library-selected-name">{selectedItem.name}</span>
            </div>

            <div className="library-image-editor">
              <Button
                type="button"
                variant="ghost"
                className="library-image-button"
                aria-label={`Escolher imagem de ${selectedItem.name}`}
                onClick={() => onChooseImage(selectedItem.id)}
              >
                <TokenPreview
                  item={selectedItem}
                  large
                  remoteImageUrl={remoteImageUrls?.get(selectedItem.id)}
                />
                <span className="library-image-badge" aria-hidden="true">
                  <UploadIcon size={14} />
                </span>
              </Button>
              <div className="library-image-copy">
                <strong>Imagem</strong>
                <span>
                  PNG, JPEG, WebP ou GIF animado · até{" "}
                  {MAX_IMAGE_FILE_SIZE_MB} MB.
                </span>
                <Button
                  type="button"
                  variant="link"
                  className="text-button"
                  onClick={() => onChooseImage(selectedItem.id)}
                >
                  {selectedItem.imageDataUrl
                    ? "Trocar imagem"
                    : "Escolher imagem"}
                </Button>
                {selectedItem.imageDataUrl ? (
                  <Button
                    type="button"
                    variant="link"
                    className="text-button danger"
                    onClick={() =>
                      onPatch(selectedItem.id, { imageDataUrl: null })
                    }
                  >
                    Remover imagem
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="field library-variants-field">
              <div className="field-heading">
                <span>Variantes de imagem</span>
                <small>
                  {selectedItem.variants.length}/{MAX_TOKEN_IMAGE_VARIANTS}
                </small>
              </div>
              <div className="token-variants">
                {selectedItem.variants.map((variantUrl, index) => {
                  const active = selectedItem.imageDataUrl === variantUrl;

                  return (
                    <div key={index} className="token-variant">
                      <Button
                        type="button"
                        variant="ghost"
                        className={`token-variant-preview${
                          active ? " is-active" : ""
                        }`}
                        aria-label={`Aplicar variante ${index + 1}`}
                        aria-pressed={active}
                        title={`Aplicar variante ${index + 1}`}
                        onClick={() =>
                          onPatch(selectedItem.id, { imageDataUrl: variantUrl })
                        }
                      >
                        <img src={variantUrl} alt="" />
                        <kbd>{index + 1}</kbd>
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-xs"
                        className="token-variant-remove"
                        aria-label={`Remover variante ${index + 1}`}
                        title={`Remover variante ${index + 1}`}
                        onClick={() => {
                          const variants = selectedItem.variants.filter(
                            (_, variantIndex) => variantIndex !== index,
                          );

                          onPatch(selectedItem.id, {
                            variants,
                            ...(active
                              ? { imageDataUrl: variants[0] ?? null }
                              : {}),
                          });
                        }}
                      >
                        <CloseIcon size={12} />
                      </Button>
                    </div>
                  );
                })}
                {selectedItem.variants.length < MAX_TOKEN_IMAGE_VARIANTS ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="token-variant-add"
                    aria-label="Adicionar variante de imagem à biblioteca"
                    onClick={() => onChooseVariant(selectedItem.id)}
                  >
                    <PlusIcon size={18} />
                    <span>Adicionar</span>
                  </Button>
                ) : null}
              </div>
              <small className="field-hint variant-hint">
                Use as teclas de 1 a 9 para aplicar uma variante na mesa.
              </small>
            </div>

            {onOpenDossier ? (
              <Button
                type="button"
                variant={selectedItem.creatureId ? "outline" : "ghost"}
                className="library-link-sheet"
                onClick={() => onOpenDossier(selectedItem.id)}
              >
                <FlameIcon size={14} />
                {selectedItem.creatureId
                  ? "Abrir ficha do bestiário"
                  : "Vincular ficha do bestiário"}
              </Button>
            ) : null}

            <Label className="field library-name-field">
              <span>Nome</span>
              <Input
                className="control"
                type="text"
                value={selectedItem.name}
                maxLength={48}
                onChange={(event) =>
                  onPatch(selectedItem.id, { name: event.target.value })
                }
              />
            </Label>

            <div className="field library-color-field">
              <span>Cor</span>
              <Label className="library-color-control">
                <input
                  type="color"
                  value={selectedItem.color}
                  aria-label="Cor do token"
                  onChange={(event) =>
                    onPatch(selectedItem.id, { color: event.target.value })
                  }
                />
                <span style={{ backgroundColor: selectedItem.color }} />
                <output>{selectedItem.color.toUpperCase()}</output>
              </Label>
            </div>

            <div className="field library-frame-field">
              <span>Moldura</span>
              <ToggleGroup
                className="segmented"
                aria-label="Moldura do token"
                value={[selectedItem.frame]}
                onValueChange={(value) => {
                  const frame = value[0];
                  if (
                    frame === "none" ||
                    frame === "circle" ||
                    frame === "square"
                  ) {
                    onPatch(selectedItem.id, { frame });
                  }
                }}
                variant="outline"
                spacing={0}
              >
                {(
                  [
                    ["none", "Nenhuma"],
                    ["circle", "Círculo"],
                    ["square", "Quadrada"],
                  ] as const
                ).map(([frame, label]) => (
                  <ToggleGroupItem
                    key={frame}
                    value={frame}
                    className={selectedItem.frame === frame ? "is-active" : ""}
                  >
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>

            <Label className="range-field library-opacity-field">
              <span>
                <b>Opacidade</b>
                <output>{Math.round(selectedItem.opacity * 100)}%</output>
              </span>
              <Slider
                min={0.1}
                max={1}
                step={0.05}
                value={selectedItem.opacity}
                onValueChange={(value) =>
                  onPatch(selectedItem.id, {
                    opacity: typeof value === "number" ? value : value[0],
                  })
                }
              />
            </Label>

            <Label className="range-field library-size-field">
              <span>
                <b>Tamanho padrão</b>
                <output>{Math.round(selectedItem.defaultSize)} px</output>
              </span>
              <Slider
                min={24}
                max={240}
                step={2}
                value={selectedItem.defaultSize}
                onValueChange={(value) =>
                  onPatch(selectedItem.id, {
                    defaultSize: typeof value === "number" ? value : value[0],
                  })
                }
              />
            </Label>

            <div
              className="library-mirror-options"
              role="group"
              aria-label="Espelhar token"
            >
              <Button
                type="button"
                variant="outline"
                className={`library-option${selectedItem.mirrorX ? " is-active" : ""}`}
                aria-pressed={selectedItem.mirrorX}
                onClick={() =>
                  onPatch(selectedItem.id, { mirrorX: !selectedItem.mirrorX })
                }
              >
                <span aria-hidden="true">↔</span>
                Espelhar X
              </Button>
              <Button
                type="button"
                variant="outline"
                className={`library-option${selectedItem.mirrorY ? " is-active" : ""}`}
                aria-pressed={selectedItem.mirrorY}
                onClick={() =>
                  onPatch(selectedItem.id, { mirrorY: !selectedItem.mirrorY })
                }
              >
                <span aria-hidden="true">↕</span>
                Espelhar Y
              </Button>
            </div>

            <div className="library-toggle toggle-row">
              <span>
                <strong>Exibir nome</strong>
                <small>Mostra a etiqueta sob o token na mesa.</small>
              </span>
              <Switch
                checked={selectedItem.showLabel}
                onCheckedChange={(showLabel) =>
                  onPatch(selectedItem.id, { showLabel })
                }
                aria-label="Exibir nome"
              />
            </div>
          </section>
        ) : null}
      </ScrollArea>

      {activeView === "editor" && selectedItem ? (
        <footer className="library-footer">
          <Button
            type="button"
            variant="destructive"
            className="library-delete secondary-button danger"
            onClick={() => onDelete(selectedItem.id)}
          >
            <TrashIcon size={17} />
            Excluir
          </Button>
          <Button
            type="button"
            className="library-place primary-button"
            onClick={() => onPlace(selectedItem.id)}
          >
            <ImageIcon size={17} />
            Colocar na mesa
          </Button>
        </footer>
      ) : null}
    </aside>
  );
}
