import { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { useSignedAssetUrls } from "@/api/assetUrls";
import type { ObjectLibraryItem, TokenLibraryItem } from "@/types/api";
import { Page } from "@/components/AppShell";
import { EmptyState, ErrorState, GridSkeleton } from "@/components/states";
import { useSelection } from "@/hooks/useSelection";
import { useShortcuts } from "@/hooks/useShortcuts";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { BulkBar } from "@/components/BulkBar";
import { NativeSelect } from "@/components/NativeSelect";
import { SearchBox } from "@/components/SearchBox";
import { LuPlus, LuUpload } from "react-icons/lu";
import {
  LibraryTile,
  type LibraryTileItem,
} from "@/pages/library/components/LibraryTile";
import { useCreatures } from "@/hooks/bestiaryQueries";
import { CREATURE_LIBRARY_KEY } from "@/stores/sync/accountLibrary";
import { OrphanSheets } from "@/pages/library/components/OrphanSheets";
import { useBatchUpload } from "@/hooks/useBatchUpload";
import { useFileDrop } from "@/hooks/useFileDrop";
import {
  useCreateObjectItem,
  useCreateTokenItem,
  useDeleteLibraryItems,
  useObjectItems,
  useTokenItems,
  type LibraryKind,
} from "@/hooks/libraryQueries";

const layerLabel = { "below-tokens": "abaixo", "above-tokens": "acima" } as const;

const WORLD_CELL = 50;

type SortBy = "name" | "recent";

function tokenToTile(
  item: TokenLibraryItem,
  url: string | undefined,
  hasSheet: boolean,
): LibraryTileItem {
  const cells = item.defaultSize / WORLD_CELL;
  return {
    id: item.id,
    name: item.name,
    meta: `${Math.round(item.defaultSize)} px`,
    color: item.color,
    frame: item.frame,
    imageUrl: url,
    widthCells: cells,
    heightCells: cells,
    hasSheet,
  };
}

function objectToTile(item: ObjectLibraryItem, url?: string): LibraryTileItem {
  return {
    id: item.id,
    name: item.name,
    meta: `${Math.round(item.defaultWidth)}×${Math.round(item.defaultHeight)} · ${layerLabel[item.defaultLayer]}`,
    frame: "square",
    imageUrl: url,
    widthCells: item.defaultWidth / WORLD_CELL,
    heightCells: item.defaultHeight / WORLD_CELL,
  };
}

export function LibraryPage() {
  const { kind: kindParam } = useParams();
  const kind: LibraryKind = kindParam === "objects" ? "object" : "token";
  const navigate = useNavigate();

  const tokens = useTokenItems();
  const objects = useObjectItems();
  const active = kind === "token" ? tokens : objects;

  const createToken = useCreateTokenItem();
  const createObject = useCreateObjectItem();
  const removeItems = useDeleteLibraryItems();

  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("name");
  const creatures = useCreatures();

  const itemsWithSheet = useMemo(() => {
    const linked = new Set<string>();
    for (const creature of creatures.data ?? []) {
      const id = creature.data?.[CREATURE_LIBRARY_KEY];
      if (typeof id === "string" && id) linked.add(id);
    }
    return linked;
  }, [creatures.data]);
  const [confirming, setConfirming] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const rawItems = useMemo(() => active.data ?? [], [active.data]);

  const assetIds = useMemo(
    () => rawItems.map((item) => item.imageAssetId),
    [rawItems],
  );
  const urls = useSignedAssetUrls(assetIds);

  const tiles = useMemo(() => {
    const ordered = [...rawItems].sort((a, b) =>
      sortBy === "name"
        ? a.name.localeCompare(b.name)
        : (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
    );

    const mapped = ordered.map((item) =>
      kind === "token"
        ? tokenToTile(
            item as TokenLibraryItem,
            urls.get(item.imageAssetId ?? ""),
            itemsWithSheet.has(item.id),
          )
        : objectToTile(item as ObjectLibraryItem, urls.get(item.imageAssetId ?? "")),
    );

    const normalized = query.trim().toLowerCase();
    if (!normalized) return mapped;
    return mapped.filter((tile) => tile.name.toLowerCase().includes(normalized));
  }, [rawItems, kind, urls, query, sortBy, itemsWithSheet]);

  const selection = useSelection(tiles.map((tile) => tile.id));

  const createFromUpload = useMemo(
    () =>
      kind === "token"
        ? async (input: { name: string; imageAssetId: string }) => {
            await createToken.mutateAsync(input);
          }
        : async (input: { name: string; imageAssetId: string }) => {
            await createObject.mutateAsync(input);
          },
    [kind, createToken, createObject],
  );

  const { upload, progress } = useBatchUpload(createFromUpload);

  const createBlankItem = useCallback(() => {
    if (kind === "token") {
      createToken.mutate(
        { name: "Novo token" },
        {
          onSuccess: (item) => navigate(`/library/tokens/${item.id}`),
        },
      );
      return;
    }
    createObject.mutate(
      { name: "Novo objeto" },
      {
        onSuccess: (item) => navigate(`/library/objects/${item.id}`),
      },
    );
  }, [kind, createToken, createObject, navigate]);
  const dragging = useFileDrop(upload);

  useShortcuts(
    useMemo(
      () => [
        { key: "u", handler: () => fileInput.current?.click() },
        { key: "a", handler: () => selection.selectAll(), shift: true },
        { key: "Escape", handler: () => selection.clear() },
      ],
      [selection],
    ),
  );

  function duplicate(id: string) {
    const source = rawItems.find((item) => item.id === id);
    if (!source) return;

    if (kind === "token") {
      const token = source as TokenLibraryItem;
      createToken.mutate({
        name: `${token.name} (cópia)`,
        color: token.color,
        frame: token.frame,
        opacity: token.opacity,
        defaultSize: token.defaultSize,
        rotation: token.rotation,
        mirrorX: token.mirrorX,
        mirrorY: token.mirrorY,
        showLabel: token.showLabel,
        imageAssetId: token.imageAssetId,
        variantAssetIds: token.variantAssetIds,
      });
    } else {
      const object = source as ObjectLibraryItem;
      createObject.mutate({
        name: `${object.name} (cópia)`,
        defaultWidth: object.defaultWidth,
        defaultHeight: object.defaultHeight,
        defaultLayer: object.defaultLayer,
        lockAspectRatio: object.lockAspectRatio,
        imageAssetId: object.imageAssetId,
      });
    }
  }

  const tabs: Array<{ id: LibraryKind; label: string; count: number; to: string }> = [
    { id: "token", label: "Tokens", count: tokens.data?.length ?? 0, to: "/library/tokens" },
    { id: "object", label: "Objetos", count: objects.data?.length ?? 0, to: "/library/objects" },
  ];

  return (
    <Page
      title="Biblioteca"
      description="Tokens e objetos reutilizáveis, disponíveis em qualquer campanha."
      actions={
        <>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            hidden
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length > 0) void upload(files);
            }}
          />
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <LuUpload size={14} />
            Enviar imagens
          </Button>
          <Button
            variant="tally"
            disabled={createToken.isPending || createObject.isPending}
            onClick={createBlankItem}
          >
            <LuPlus size={14} />
            Novo item
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Tipo de item"
          className="flex gap-0.5 rounded-md border border-line-soft bg-ink-900 p-0.5"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={tab.id === kind}
              onClick={() => navigate(tab.to)}
              className={`eyebrow flex h-8 items-center gap-2 rounded-sm px-3 transition-colors ${
                tab.id === kind
                  ? "bg-ink-750 text-paper"
                  : "text-ink-400 hover:text-paper"
              }`}
            >
              <span>{tab.label}</span>
              <span className="numeral text-micro text-ink-500">{tab.count}</span>
            </button>
          ))}
        </div>

        <SearchBox
          value={query}
          onValueChange={setQuery}
          placeholder="Buscar no acervo…"
          label="Buscar no acervo"
        />

        <NativeSelect
          value={sortBy}
          aria-label="Ordenar"
          className="w-auto min-w-36"
          onChange={(event) => setSortBy(event.target.value as SortBy)}
        >
          <option value="name">Por nome</option>
          <option value="recent">Mais recentes</option>
        </NativeSelect>

        <span className="numeral shrink-0 text-micro text-ink-500">
          {progress
            ? `enviando ${progress.done}/${progress.total}`
            : `${tiles.length} ${tiles.length === 1 ? "item" : "itens"}`}
        </span>
      </div>

      {active.isPending ? <GridSkeleton /> : null}

      {active.isError ? (
        <ErrorState
          message={active.error instanceof Error ? active.error.message : "Erro desconhecido."}
          onRetry={() => void active.refetch()}
        />
      ) : null}

      {active.isSuccess && rawItems.length === 0 ? (
        <EmptyState
          title={kind === "token" ? "Nenhum token ainda" : "Nenhum objeto ainda"}
          description={
            kind === "token"
              ? "Tokens são os personagens e criaturas que você posiciona na mesa. Arraste imagens para esta janela ou envie pelo botão acima."
              : "Objetos são cenário: móveis, portas, decoração. Arraste imagens para esta janela ou envie pelo botão acima."
          }
          actions={
            <Button variant="outline" onClick={() => fileInput.current?.click()}>
              <LuUpload size={14} />
              Enviar imagens
            </Button>
          }
          hint="Dica: solte vários arquivos de uma vez"
        />
      ) : null}

      {active.isSuccess && rawItems.length > 0 ? (
        <>
          {tiles.length === 0 ? (
            <EmptyState
              title="Nada encontrado"
              description={`Nenhum item corresponde a "${query}".`}
              actions={
                <Button variant="outline" onClick={() => setQuery("")}>
                  Limpar busca
                </Button>
              }
            />
          ) : (
            <ul
              className={`grid list-none grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-(--list-gap) p-0 transition-opacity ${
                active.isFetching ? "opacity-60" : ""
              }`}
            >
              {tiles.map((tile) => (
                <LibraryTile
                  key={tile.id}
                  item={tile}
                  href={`/library/${kind === "token" ? "tokens" : "objects"}/${tile.id}`}
                  selected={selection.isSelected(tile.id)}
                  onToggle={() => selection.toggle(tile.id)}
                  onDuplicate={() => duplicate(tile.id)}
                  onDelete={() => {
                    selection.clear();
                    removeItems.mutate({ kind, ids: [tile.id] });
                  }}
                />
              ))}
            </ul>
          )}

          {selection.count > 0 ? (
            <BulkBar
              count={selection.count}
              noun="selecionado"
              pluralNoun="selecionados"
              onSelectAll={selection.selectAll}
              onClear={selection.clear}
              onDelete={() => setConfirming(true)}
            />
          ) : null}
        </>
      ) : null}

      {kind === "token" ? <OrphanSheets /> : null}

      {dragging ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 grid place-items-center bg-ink-950/80 p-10"
        >
          <div className="eyebrow grid h-full w-full place-items-center rounded-lg border-2 border-dashed border-tally-500 text-tally-400">
            Solte para enviar
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Excluir ${selection.count} ${selection.count === 1 ? "item" : "itens"}?`}
        description="As mesas que já usam estes itens mantêm as cópias posicionadas. Esta ação não pode ser desfeita."
        onConfirm={() => {
          const ids = Array.from(selection.selected);
          selection.clear();
          removeItems.mutate({ kind, ids });
        }}
      />
    </Page>
  );
}
