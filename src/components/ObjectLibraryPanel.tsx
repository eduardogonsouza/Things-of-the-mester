import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ObjectLibraryItem } from "../model";
import { CloseIcon, ImageIcon, PlusIcon, TrashIcon, UploadIcon } from "./Icons";

interface ObjectLibraryPanelProps {
  items: ObjectLibraryItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  onCreate: () => void;
  onPatch: (id: string, patch: Partial<ObjectLibraryItem>) => void;
  onPlace: (id: string) => void;
  onDelete: (id: string) => void;
  onChooseImage: (id: string) => void;
  remoteImageUrls?: Map<string, string>;
}

function ObjectPreview({
  item,
  large = false,
  remoteImageUrl,
}: {
  item: ObjectLibraryItem;
  large?: boolean;
  remoteImageUrl?: string;
}) {
  const image = item.imageDataUrl ?? remoteImageUrl ?? null;
  return (
    <span
      className={`library-token-preview object-library-preview${large ? " is-large" : ""}`}
    >
      {image ? (
        <img src={image} alt="" />
      ) : (
        <ImageIcon size={large ? 30 : 22} />
      )}
    </span>
  );
}

export function ObjectLibraryPanel({
  items,
  selectedId,
  onSelect,
  onClose,
  onCreate,
  onPatch,
  onPlace,
  onDelete,
  onChooseImage,
  remoteImageUrls,
}: ObjectLibraryPanelProps) {
  const [query, setQuery] = useState("");
  const [activeView, setActiveView] = useState<"catalog" | "editor">("catalog");
  const selectedItem = items.find((item) => item.id === selectedId) ?? null;
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    return normalizedQuery
      ? items.filter((item) =>
          item.name.toLocaleLowerCase("pt-BR").includes(normalizedQuery),
        )
      : items;
  }, [items, query]);

  const createForEditing = () => {
    onCreate();
    setActiveView("editor");
  };

  const selectForEditing = (id: string) => {
    onSelect(id);
    setActiveView("editor");
  };

  return (
    <aside className="library-panel" aria-label="Biblioteca de objetos">
      <header className="library-header">
        <div className="library-heading">
          <span className="eyebrow">OBJETOS</span>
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
            <span>Criar objeto</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="library-close icon-button subtle"
            aria-label="Fechar biblioteca de objetos"
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </Button>
        </div>
      </header>

      <ToggleGroup
        className="library-view-switch"
        aria-label="Seção da biblioteca de objetos"
        value={[activeView]}
        onValueChange={(value) => {
          if (value[0] === "catalog") {
            setActiveView("catalog");
          } else if (value[0] === "editor" && selectedItem) {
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
            <span className="visually-hidden">Buscar objetos</span>
            <span className="library-search-symbol" aria-hidden="true">
              ⌕
            </span>
            <Input
              className="control"
              type="search"
              value={query}
              placeholder="Buscar objeto..."
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
            />
          </Label>
        </div>
      ) : null}

      <ScrollArea className="library-scroll">
        {activeView === "catalog" ? (
          <section className="library-catalog" aria-label="Objetos salvos">
            {filteredItems.length ? (
              <div
                className="object-library-grid"
                data-total-count={filteredItems.length}
              >
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className={`library-card${
                      item.id === selectedId ? " is-selected" : ""
                    }`}
                    data-object-library-id={item.id}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      className="library-card-select"
                      aria-label={`Editar ${item.name}`}
                      onClick={() => selectForEditing(item.id)}
                    >
                      <ObjectPreview
                        item={item}
                        remoteImageUrl={remoteImageUrls?.get(item.id)}
                      />
                      <span className="library-card-name">{item.name}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      className="library-card-place"
                      aria-label={`Colocar ${item.name} na mesa`}
                      onClick={() => onPlace(item.id)}
                    >
                      <PlusIcon size={15} />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="library-empty" role="status">
                <ImageIcon size={25} />
                <strong>
                  {items.length ? "Nada encontrado" : "Nenhum objeto salvo"}
                </strong>
                <span>
                  {items.length
                    ? "Tente buscar por outro nome."
                    : "Crie objetos reutilizáveis para suas cenas."}
                </span>
                {!items.length ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="secondary-button"
                    onClick={createForEditing}
                  >
                    <PlusIcon size={16} />
                    Criar primeiro objeto
                  </Button>
                ) : null}
              </div>
            )}
          </section>
        ) : null}

        {activeView === "editor" && selectedItem ? (
          <section className="library-editor" aria-label="Editar objeto salvo">
            <div className="library-section-heading">
              <div>
                <span className="eyebrow">SELECIONADO</span>
                <h3>Editar objeto</h3>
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
                <ObjectPreview
                  item={selectedItem}
                  large
                  remoteImageUrl={remoteImageUrls?.get(selectedItem.id)}
                />
                <span className="library-image-badge" aria-hidden="true">
                  <UploadIcon size={14} />
                </span>
              </Button>
              <div className="library-image-copy">
                <strong>Imagem compartilhada</strong>
                <span>Atualiza todas as instâncias deste objeto.</span>
              </div>
            </div>

            <Label className="field">
              <span>Nome</span>
              <Input
                value={selectedItem.name}
                maxLength={48}
                onChange={(event) =>
                  onPatch(selectedItem.id, { name: event.target.value })
                }
              />
            </Label>

            <div className="coordinate-row object-size-row">
              <Label className="field">
                <span>Largura padrão</span>
                <Input
                  type="number"
                  min="12"
                  max="1600"
                  value={Math.round(selectedItem.defaultWidth)}
                  onChange={(event) =>
                    onPatch(selectedItem.id, {
                      defaultWidth: Math.max(
                        12,
                        Math.min(1600, Number(event.target.value)),
                      ),
                    })
                  }
                />
              </Label>
              <Label className="field">
                <span>Altura padrão</span>
                <Input
                  type="number"
                  min="12"
                  max="1000"
                  value={Math.round(selectedItem.defaultHeight)}
                  onChange={(event) =>
                    onPatch(selectedItem.id, {
                      defaultHeight: Math.max(
                        12,
                        Math.min(1000, Number(event.target.value)),
                      ),
                    })
                  }
                />
              </Label>
            </div>

            <div className="field">
              <span>Camada padrão</span>
              <ToggleGroup
                className="segmented"
                aria-label="Camada padrão do objeto"
                value={[selectedItem.defaultLayer]}
                onValueChange={(value) => {
                  const defaultLayer = value[0];
                  if (
                    defaultLayer === "below-tokens" ||
                    defaultLayer === "above-tokens"
                  ) {
                    onPatch(selectedItem.id, { defaultLayer });
                  }
                }}
                variant="outline"
                spacing={0}
              >
                <ToggleGroupItem value="below-tokens">Abaixo</ToggleGroupItem>
                <ToggleGroupItem value="above-tokens">Acima</ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="library-toggle toggle-row">
              <span>
                <strong>Manter proporção</strong>
                <small>Evita deformação ao redimensionar.</small>
              </span>
              <Switch
                checked={selectedItem.lockAspectRatio}
                onCheckedChange={(lockAspectRatio) =>
                  onPatch(selectedItem.id, { lockAspectRatio })
                }
                aria-label="Manter proporção padrão"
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
