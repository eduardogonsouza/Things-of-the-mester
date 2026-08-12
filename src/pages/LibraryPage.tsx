import { useCallback } from "react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "../api/client";
import {
  deleteObjectItem,
  deleteTokenItem,
  listObjectItems,
  listTokenItems,
} from "../api/library";
import { useAsyncData } from "../hooks/useAsyncData";
import { AppShell, StateMessage } from "./AppShell";
import { EntityGrid, formatUpdatedAt } from "./EntityGrid";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/**
 * Biblioteca da conta, compartilhada por todas as campanhas.
 *
 * A biblioteca ainda e alimentada pelo editor, que guarda os itens dentro do
 * documento da mesa. A extracao para a conta acontece na etapa de biblioteca
 * global do plano; por enquanto esta tela lista e remove o que ja existe no
 * servidor.
 */
export function LibraryPage() {
  const loadTokens = useCallback(() => listTokenItems(), []);
  const loadObjects = useCallback(() => listObjectItems(), []);

  const tokens = useAsyncData(loadTokens);
  const objects = useAsyncData(loadObjects);

  const tokenItems = tokens.data ?? [];
  const objectItems = objects.data ?? [];

  return (
    <AppShell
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
          <StateMessage
            loading={tokens.loading}
            error={tokens.error}
            empty={!tokens.loading && !tokens.error && tokenItems.length === 0}
            emptyMessage="Nenhum token na biblioteca da conta ainda."
          />

          {tokenItems.length > 0 ? (
            <EntityGrid
              items={tokenItems.map((item) => ({
                id: item.id,
                name: item.name,
                subtitle: `Tamanho ${Math.round(item.defaultSize)} · moldura ${item.frame}`,
                meta: formatUpdatedAt(item.updatedAt),
              }))}
              linkTo={() => "/library"}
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
                    toast.error(describe(cause, "Nao foi possivel remover."));
                  });
              }}
            />
          ) : null}
        </TabsContent>

        <TabsContent value="objects" className="mt-6">
          <StateMessage
            loading={objects.loading}
            error={objects.error}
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
              }))}
              linkTo={() => "/library"}
              openLabel="Detalhes"
              deleteTitle="Excluir o objeto"
              deleteDescription="As instancias deste objeto nas mesas tambem deixam de encontrar a definicao."
              onDelete={(id) => {
                void deleteObjectItem(id)
                  .then(() => {
                    objects.reload();
                    toast.success("Objeto removido da biblioteca.");
                  })
                  .catch((cause: unknown) => {
                    toast.error(describe(cause, "Nao foi possivel remover."));
                  });
              }}
            />
          ) : null}
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
