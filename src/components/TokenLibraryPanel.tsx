import { useMemo, useState } from "react";
import type { TokenLibraryItem } from "../model";
import {
  CloseIcon,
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
}: {
  item: TokenLibraryItem;
  large?: boolean;
}) {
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
      {item.imageDataUrl ? (
        <img
          src={item.imageDataUrl}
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
}: TokenLibraryPanelProps) {
  const [query, setQuery] = useState("");
  const selectedItem =
    items.find((item) => item.id === selectedId) ?? null;
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");

    if (!normalizedQuery) {
      return items;
    }

    return items.filter((item) =>
      item.name.toLocaleLowerCase("pt-BR").includes(normalizedQuery),
    );
  }, [items, query]);

  return (
    <aside className="library-panel" aria-label="Biblioteca de tokens">
      <header className="library-header">
        <div className="library-heading">
          <span className="eyebrow">TOKENS</span>
          <h2>Biblioteca</h2>
        </div>
        <div className="library-header-actions">
          <button
            type="button"
            className="library-create secondary-button"
            onClick={onCreate}
          >
            <PlusIcon size={16} />
            <span>Criar token</span>
          </button>
          <button
            type="button"
            className="library-close icon-button subtle"
            aria-label="Fechar biblioteca"
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </div>
      </header>

      <div className="library-search">
        <label>
          <span className="visually-hidden">Buscar tokens</span>
          <span className="library-search-symbol" aria-hidden="true">
            ⌕
          </span>
          <input
            className="control"
            type="search"
            value={query}
            placeholder="Buscar token..."
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="library-clear-search"
              aria-label="Limpar busca"
              onClick={() => setQuery("")}
            >
              <CloseIcon size={14} />
            </button>
          ) : null}
        </label>
      </div>

      <div className="library-scroll">
        <section className="library-catalog" aria-label="Tokens salvos">
          {filteredItems.length > 0 ? (
            <div className="library-grid">
              {filteredItems.map((item) => {
                const selected = item.id === selectedId;

                return (
                  <article
                    key={item.id}
                    className={`library-card${selected ? " is-selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="library-card-select"
                      aria-pressed={selected}
                      onClick={() => onSelect(item.id)}
                    >
                      <TokenPreview item={item} />
                      <span className="library-card-name">{item.name}</span>
                    </button>
                    <button
                      type="button"
                      className="library-card-place"
                      aria-label={`Colocar ${item.name} na mesa`}
                      title="Colocar na mesa"
                      onClick={() => onPlace(item.id)}
                    >
                      <PlusIcon size={15} />
                      <span>Colocar</span>
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="library-empty" role="status">
              <TokenIcon size={25} />
              <strong>
                {items.length === 0 ? "Nenhum token salvo" : "Nada encontrado"}
              </strong>
              <span>
                {items.length === 0
                  ? "Crie um token para reutilizá-lo na mesa."
                  : "Tente buscar por outro nome."}
              </span>
              {items.length === 0 ? (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={onCreate}
                >
                  <PlusIcon size={16} />
                  Criar primeiro token
                </button>
              ) : null}
            </div>
          )}
        </section>

        {selectedItem ? (
          <section className="library-editor" aria-label="Editar token salvo">
            <div className="library-section-heading">
              <div>
                <span className="eyebrow">SELECIONADO</span>
                <h3>Editar token</h3>
              </div>
              <span className="library-selected-name">{selectedItem.name}</span>
            </div>

            <div className="library-image-editor">
              <button
                type="button"
                className="library-image-button"
                aria-label={`Escolher imagem de ${selectedItem.name}`}
                onClick={() => onChooseImage(selectedItem.id)}
              >
                <TokenPreview item={selectedItem} large />
                <span className="library-image-badge" aria-hidden="true">
                  <UploadIcon size={14} />
                </span>
              </button>
              <div className="library-image-copy">
                <strong>Imagem</strong>
                <span>PNG, JPEG, WebP ou GIF.</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onChooseImage(selectedItem.id)}
                >
                  {selectedItem.imageDataUrl
                    ? "Trocar imagem"
                    : "Escolher imagem"}
                </button>
                {selectedItem.imageDataUrl ? (
                  <button
                    type="button"
                    className="text-button danger"
                    onClick={() =>
                      onPatch(selectedItem.id, { imageDataUrl: null })
                    }
                  >
                    Remover imagem
                  </button>
                ) : null}
              </div>
            </div>

            <label className="field library-name-field">
              <span>Nome</span>
              <input
                className="control"
                type="text"
                value={selectedItem.name}
                maxLength={48}
                onChange={(event) =>
                  onPatch(selectedItem.id, { name: event.target.value })
                }
              />
            </label>

            <div className="field library-color-field">
              <span>Cor</span>
              <label className="library-color-control">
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
              </label>
            </div>

            <div className="field library-frame-field">
              <span>Moldura</span>
              <div className="segmented" role="group" aria-label="Moldura do token">
                {(
                  [
                    ["none", "Nenhuma"],
                    ["circle", "Círculo"],
                    ["square", "Quadrada"],
                  ] as const
                ).map(([frame, label]) => (
                  <button
                    key={frame}
                    type="button"
                    className={selectedItem.frame === frame ? "is-active" : ""}
                    aria-pressed={selectedItem.frame === frame}
                    onClick={() => onPatch(selectedItem.id, { frame })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="range-field library-opacity-field">
              <span>
                <b>Opacidade</b>
                <output>{Math.round(selectedItem.opacity * 100)}%</output>
              </span>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={selectedItem.opacity}
                onChange={(event) =>
                  onPatch(selectedItem.id, {
                    opacity: Number(event.target.value),
                  })
                }
              />
            </label>

            <label className="range-field library-size-field">
              <span>
                <b>Tamanho padrão</b>
                <output>{Math.round(selectedItem.defaultSize)} px</output>
              </span>
              <input
                type="range"
                min="24"
                max="240"
                step="2"
                value={selectedItem.defaultSize}
                onChange={(event) =>
                  onPatch(selectedItem.id, {
                    defaultSize: Number(event.target.value),
                  })
                }
              />
            </label>

            <div
              className="library-mirror-options"
              role="group"
              aria-label="Espelhar token"
            >
              <button
                type="button"
                className={`library-option${selectedItem.mirrorX ? " is-active" : ""}`}
                aria-pressed={selectedItem.mirrorX}
                onClick={() =>
                  onPatch(selectedItem.id, { mirrorX: !selectedItem.mirrorX })
                }
              >
                <span aria-hidden="true">↔</span>
                Espelhar X
              </button>
              <button
                type="button"
                className={`library-option${selectedItem.mirrorY ? " is-active" : ""}`}
                aria-pressed={selectedItem.mirrorY}
                onClick={() =>
                  onPatch(selectedItem.id, { mirrorY: !selectedItem.mirrorY })
                }
              >
                <span aria-hidden="true">↕</span>
                Espelhar Y
              </button>
            </div>

            <button
              type="button"
              className="library-toggle toggle-row"
              role="switch"
              aria-checked={selectedItem.showLabel}
              onClick={() =>
                onPatch(selectedItem.id, { showLabel: !selectedItem.showLabel })
              }
            >
              <span>
                <strong>Exibir nome</strong>
                <small>Mostra a etiqueta sob o token na mesa.</small>
              </span>
              <span
                className={`switch${selectedItem.showLabel ? " is-on" : ""}`}
                aria-hidden="true"
              >
                <span />
              </span>
            </button>
          </section>
        ) : null}
      </div>

      {selectedItem ? (
        <footer className="library-footer">
          <button
            type="button"
            className="library-delete secondary-button danger"
            onClick={() => onDelete(selectedItem.id)}
          >
            <TrashIcon size={17} />
            Excluir
          </button>
          <button
            type="button"
            className="library-place primary-button"
            onClick={() => onPlace(selectedItem.id)}
          >
            <ImageIcon size={17} />
            Colocar na mesa
          </button>
        </footer>
      ) : null}
    </aside>
  );
}
