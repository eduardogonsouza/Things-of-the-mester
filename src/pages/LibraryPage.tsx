import { useCallback } from "react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signAssets } from "../api/assets";
import { ApiError } from "../api/client";
import {
  deleteObjectItem,
  deleteTokenItem,
  listObjectItems,
  listTokenItems,
} from "../api/library";
import { useAsyncData } from "../hooks/useAsyncData";
import { PageShell, StateMessage } from "./AppShell";
import { EntityGrid, formatUpdatedAt, formatUpdatedAtTitle } from "./EntityGrid";
import { LibraryItemCreator } from "./LibraryItemCreator";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function LibraryPage() {
  const loadTokens = useCallback(() => listTokenItems(), []);
  const loadObjects = useCallback(() => listObjectItems(), []);

  const tokens = useAsyncData(loadTokens);
  const objects = useAsyncData(loadObjects);

  const tokenItems = tokens.data ?? [];
  const objectItems = objects.data ?? [];

  /**
   * As imagens vivem no Storage privado, entao a listagem so traz o id do
   * asset. Uma unica chamada assina todas as miniaturas das duas abas de uma
   * vez, em vez de uma requisicao por cartao.
   */
  const loadThumbnails = useCallback(async () => {
    const ids = [
      ...tokenItems.map((item) => item.imageAssetId),
      ...objectItems.map((item) => item.imageAssetId),
    ].filter((id): id is string => id !== null);

    if (ids.length === 0) return new Map<string, string>();

    const { assets } = await signAssets([...new Set(ids)]);
    return new Map(
      assets
        .filter((asset) => asset.url)
        .map((asset) => [asset.id, asset.url as string]),
    );
  }, [tokenItems, objectItems]);

  const thumbnails = useAsyncData(loadThumbnails, [
    tokenItems.length,
    objectItems.length,
  ]);

  const thumbnailFor = (assetId: string | null) =>
    assetId ? (thumbnails.data?.get(assetId) ?? null) : null;

  return (
    <PageShell
      title="Biblioteca"
      description="Tokens e objetos reutilizaveis da sua conta, disponiveis em qualquer campanha."
    >
      <Tabs defaultValue="tokens">
        <TabsList>
          <TabsTrigger value="tokens">
            Tokens ({tokenItems.length})
          </TabsTrigger>
          <TabsTrigger value="objects">
            Objetos ({objectItems.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tokens" className="mt-6">
          <LibraryItemCreator kind="token" onCreated={tokens.reload} />

          <StateMessage
            loading={tokens.loading}
            error={tokens.error}
            onRetry={tokens.reload}
            empty={!tokens.loading && !tokens.error && tokenItems.length === 0}
            emptyMessage="Nenhum token na biblioteca da conta ainda."
          />

          {tokenItems.length > 0 ? (
            <EntityGrid
              items={tokenItems.map((item) => ({
                id: item.id,
                name: item.name,
                subtitle: `Tamanho ${Math.round(item.defaultSize)} · moldura ${{ circle: "circular", square: "quadrada", none: "sem moldura" }[item.frame]}`,
                meta: formatUpdatedAt(item.updatedAt),
                metaTitle: formatUpdatedAtTitle(item.updatedAt),
                imageUrl: thumbnailFor(item.imageAssetId),
              }))}
              linkTo={(id) => `/library/token/${id}`}
              openLabel="Detalhes"
              deleteTitle="Excluir o token"
              deleteDescription="As mesas que usam este item passam a tratar as copias existentes como independentes."
              onDelete={(id) => {
                void deleteTokenItem(id)
                  .then(() => {
                    tokens.reload();
                    toast.success("Token removido da biblioteca.");
                  })
                  .catch((cause: unknown) => {
                    toast.error(describe(cause, "Não foi possível remover."));
                  });
              }}
            />
          ) : null}
        </TabsContent>

        <TabsContent value="objects" className="mt-6">
          <LibraryItemCreator kind="object" onCreated={objects.reload} />

          <StateMessage
            loading={objects.loading}
            error={objects.error}
            onRetry={objects.reload}
            empty={
              !objects.loading && !objects.error && objectItems.length === 0
            }
            emptyMessage="Nenhum objeto na biblioteca da conta ainda."
          />

          {objectItems.length > 0 ? (
            <EntityGrid
              items={objectItems.map((item) => ({
                id: item.id,
                name: item.name,
                subtitle: `${Math.round(item.defaultWidth)} × ${Math.round(item.defaultHeight)} · ${item.defaultLayer === "below-tokens" ? "abaixo dos tokens" : "acima dos tokens"}`,
                meta: formatUpdatedAt(item.updatedAt),
                metaTitle: formatUpdatedAtTitle(item.updatedAt),
                imageUrl: thumbnailFor(item.imageAssetId),
              }))}
              linkTo={(id) => `/library/object/${id}`}
              openLabel="Detalhes"
              deleteTitle="Excluir o objeto"
              deleteDescription="As instâncias deste objeto nas mesas também deixam de encontrar a definição."
              onDelete={(id) => {
                void deleteObjectItem(id)
                  .then(() => {
                    objects.reload();
                    toast.success("Objeto removido da biblioteca.");
                  })
                  .catch((cause: unknown) => {
                    toast.error(describe(cause, "Não foi possível remover."));
                  });
              }}
            />
          ) : null}
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}
