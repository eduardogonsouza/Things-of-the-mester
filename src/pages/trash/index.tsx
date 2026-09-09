import { useState } from "react";
import { Button } from "@/components/Button";
import { Page } from "@/components/AppShell";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { formatUpdatedAt, formatUpdatedAtTitle } from "@/helpers/formatDate";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LuTrash2 } from "react-icons/lu";
import { usePurge, useRestore, useTrash } from "@/hooks/campaignQueries";

type ArchivedKind = "campaign" | "tabletop";
type PurgeTarget = { kind: ArchivedKind; id: string; name: string };
type ArchivedItem = { id: string; name: string; deletedAt: string | null };

function TrashSection({
  heading,
  kind,
  items,
  restoring,
  onRestore,
  onPurge,
}: {
  heading: string;
  kind: ArchivedKind;
  items: ArchivedItem[];
  restoring: boolean;
  onRestore: (id: string) => void;
  onPurge: (target: PurgeTarget) => void;
}) {
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="eyebrow border-b border-line-soft pb-2.5 text-ink-400">{heading}</h2>
      <ul className="flex list-none flex-col p-0">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-md px-2.5 py-(--row-pad-y) transition-colors hover:bg-ink-900"
          >
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-ink-600" />
            <span className="min-w-0 flex-1 truncate text-sm text-ink-300">{item.name}</span>
            <span
              className="numeral hidden shrink-0 text-micro text-ink-500 sm:block"
              title={formatUpdatedAtTitle(item.deletedAt)}
            >
              arquivada {formatUpdatedAt(item.deletedAt)}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                disabled={restoring}
                onClick={() => onRestore(item.id)}
              >
                Restaurar
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Excluir ${item.name} para sempre`}
                onClick={() => onPurge({ kind, id: item.id, name: item.name })}
              >
                <LuTrash2 size={14} />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TrashPage() {
  const { campaigns, tabletops } = useTrash();
  const restore = useRestore();
  const purge = usePurge();
  const [purging, setPurging] = useState<PurgeTarget | null>(null);

  const campaignList = campaigns.data ?? [];
  const tabletopList = tabletops.data ?? [];
  const total = campaignList.length + tabletopList.length;
  const pending = campaigns.isPending || tabletops.isPending;
  const failed = campaigns.isError || tabletops.isError;

  return (
    <Page
      title="Lixeira"
      description="O que foi arquivado continua aqui até você excluir de vez."
      breadcrumbs={[{ label: "Campanhas", to: "/campaigns" }, { label: "Lixeira" }]}
    >
      {pending ? <ListSkeleton rows={3} /> : null}

      {failed ? (
        <ErrorState
          message="Não foi possível carregar a lixeira."
          onRetry={() => {
            void campaigns.refetch();
            void tabletops.refetch();
          }}
        />
      ) : null}

      {!pending && !failed && total === 0 ? (
        <EmptyState
          title="A lixeira está vazia"
          description="Campanhas e mesas arquivadas aparecem aqui, com o conteúdo intacto, até você decidir excluir definitivamente ou restaurar."
        />
      ) : null}

      {!pending && !failed ? (
        <div className="flex flex-col gap-9">
          <TrashSection
            heading="Campanhas"
            kind="campaign"
            items={campaignList}
            restoring={restore.isPending}
            onRestore={(id) => restore.mutate({ kind: "campaign", id })}
            onPurge={setPurging}
          />
          <TrashSection
            heading="Mesas"
            kind="tabletop"
            items={tabletopList}
            restoring={restore.isPending}
            onRestore={(id) => restore.mutate({ kind: "tabletop", id })}
            onPurge={setPurging}
          />
        </div>
      ) : null}

      <ConfirmDialog
        open={purging !== null}
        onOpenChange={(open) => setPurging(open ? purging : null)}
        title={`Excluir "${purging?.name ?? ""}" para sempre?`}
        description={
          purging?.kind === "campaign"
            ? "A campanha e todas as mesas dentro dela desaparecem definitivamente. Não existe como recuperar depois."
            : "Todas as cenas, tokens e objetos desta mesa desaparecem definitivamente. Não existe como recuperar depois."
        }
        confirmLabel="Excluir para sempre"
        onConfirm={() => {
          if (purging) purge.mutate({ kind: purging.kind, id: purging.id });
        }}
      />
    </Page>
  );
}
