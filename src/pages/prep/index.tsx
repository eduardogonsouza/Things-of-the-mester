import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/Button";
import { Input } from "@/components/Input";
import { Textarea } from "@/components/Textarea";
import { ApiError } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import {
  getTabletop,
  getTabletopPrep,
  saveTabletopPrep,
  undoSnapshot,
} from "@/api/tabletops";
import type { ChecklistItem } from "@/types/api";
import { useCreatures } from "@/hooks/bestiaryQueries";
import { getSystem, summarize } from "@/helpers/bestiary/systems";
import { elementColor } from "@/helpers/bestiary/ordemParanormal";
import { Fieldset } from "@/components/Fieldset";
import { NativeSelect } from "@/components/NativeSelect";
import { Page } from "@/components/AppShell";
import { ErrorState, ListSkeleton } from "@/components/states";
import { LuPlus, LuTrash2 } from "react-icons/lu";
import { formatUpdatedAt, formatUpdatedAtTitle } from "@/helpers/formatDate";
import { ConfirmDialog } from "@/components/ConfirmDialog";

function newId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function PrepPage() {
  const { id = "" } = useParams();
  const client = useQueryClient();

  const tabletop = useQuery({
    queryKey: queryKeys.tabletops.detail(id),
    queryFn: () => getTabletop(id),
    enabled: id.length > 0,
  });

  const prep = useQuery({
    queryKey: queryKeys.prep.tabletop(id),
    queryFn: () => getTabletopPrep(id),
    enabled: id.length > 0,
  });

  const [notes, setNotes] = useState("");
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [draft, setDraft] = useState("");
  const [creatureIds, setCreatureIds] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!prep.data || loadedFor.current === prep.data.id) return;
    loadedFor.current = prep.data.id;
    setNotes(prep.data.notes ?? "");
    setChecklist(prep.data.checklist);
    setCreatureIds(prep.data.creatureIds ?? []);
    setDirty(false);
  }, [prep.data]);

  const save = useMutation({
    mutationFn: () =>
      saveTabletopPrep(id, {
        notes: notes.trim().length === 0 ? null : notes,
        checklist,
        creatureIds,
      }),
    onSuccess: (saved) => {
      client.setQueryData(queryKeys.prep.tabletop(id), saved);
      setDirty(false);
      toast.success("Preparo salvo.");
    },
    onError: (error) =>
      toast.error(error instanceof ApiError ? error.message : "Não foi possível salvar."),
  });

  const undo = useMutation({
    mutationFn: () => undoSnapshot(id),
    onSuccess: (updated) => {
      client.setQueryData(queryKeys.tabletops.detail(id), updated);
      toast.success("Versão anterior restaurada. Recarregue a mesa se ela estiver aberta.");
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError ? error.message : "Não foi possível restaurar.",
      ),
  });

  const previousAt = tabletop.data?.previousSnapshotAt ?? null;

  const bestiary = useCreatures();
  const chosen = (bestiary.data ?? []).filter((entry) =>
    creatureIds.includes(entry.id),
  );
  const available = (bestiary.data ?? []).filter(
    (entry) => !creatureIds.includes(entry.id),
  );

  const done = useMemo(() => checklist.filter((item) => item.done).length, [checklist]);

  function mutateChecklist(next: ChecklistItem[]) {
    setChecklist(next);
    setDirty(true);
  }

  function addItem() {
    const label = draft.trim();
    if (!label || checklist.length >= 100) return;
    mutateChecklist([...checklist, { id: newId(), label, done: false }]);
    setDraft("");
  }

  if (prep.isPending || tabletop.isPending) {
    return (
      <Page title="Preparo" description="Notas e checklist desta mesa.">
        <ListSkeleton rows={3} />
      </Page>
    );
  }

  if (prep.isError) {
    return (
      <Page title="Preparo" description="Notas e checklist desta mesa.">
        <ErrorState
          message={prep.error instanceof Error ? prep.error.message : "Erro desconhecido."}
          onRetry={() => void prep.refetch()}
        />
      </Page>
    );
  }

  return (
    <Page
      title={tabletop.data?.name ?? "Preparo"}
      description="O que precisa estar pronto antes de abrir esta mesa."
      breadcrumbs={[
        { label: "Campanhas", to: "/campaigns" },
        ...(tabletop.data
          ? [{ label: "Mesas", to: `/campaigns/${tabletop.data.campaignId}` }]
          : []),
        { label: "Preparo" },
      ]}
      actions={
        <>
          <Link to={`/tabletop/${id}`} className={buttonVariants({ variant: "outline" })}>
            Abrir a mesa
          </Link>
          <Button
            variant="tally"
            disabled={!dirty || save.isPending}
            onClick={() => save.mutate()}
          >
            {save.isPending ? "Salvando…" : dirty ? "Salvar" : "Salvo"}
          </Button>
        </>
      }
    >
      <div className="flex max-w-3xl flex-col gap-4">
        <Fieldset
          title="Checklist"
          note={
            checklist.length === 0
              ? "Mapas prontos, tokens no lugar, música escolhida."
              : `${done} de ${checklist.length} concluídos.`
          }
        >
          {checklist.length > 0 ? (
            <ul className="flex list-none flex-col p-0">
              {checklist.map((item) => (
                <li
                  key={item.id}
                  className="group flex items-center gap-3 rounded-md px-2.5 py-(--row-pad-y) transition-colors hover:bg-ink-850"
                >
                  <input
                    type="checkbox"
                    checked={item.done}
                    aria-label={item.label}
                    className="size-4 shrink-0 accent-tally-500"
                    onChange={() =>
                      mutateChecklist(
                        checklist.map((entry) =>
                          entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                        ),
                      )
                    }
                  />
                  <span
                    className={`min-w-0 flex-1 text-sm ${
                      item.done ? "text-ink-500 line-through" : "text-ink-100"
                    }`}
                  >
                    {item.label}
                  </span>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remover ${item.label}`}
                    className="opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    onClick={() =>
                      mutateChecklist(checklist.filter((entry) => entry.id !== item.id))
                    }
                  >
                    <LuTrash2 size={14} />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="flex gap-2">
            <Input
              value={draft}
              maxLength={200}
              placeholder="Adicionar um item…"
              aria-label="Novo item do checklist"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addItem();
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={draft.trim().length === 0 || checklist.length >= 100}
              onClick={addItem}
            >
              <LuPlus size={14} />
              Adicionar
            </Button>
          </div>
        </Fieldset>

        <Fieldset
          title="Ameaças da sessão"
          note="As criaturas do bestiário que você planeja usar nesta mesa."
        >
          {chosen.length > 0 ? (
            <ul className="flex list-none flex-col p-0">
              {chosen.map((entry) => (
                <li
                  key={entry.id}
                  className="group relative flex items-center gap-3 rounded-md px-2.5 py-(--row-pad-y) transition-colors hover:bg-ink-850"
                >
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: elementColor(entry.data.elemento) }}
                  />
                  <Link
                    className="min-w-0 flex-1 truncate text-sm text-ink-100 transition-colors after:absolute after:inset-0 after:rounded-md after:content-[''] group-hover:text-tally-400"
                    to={`/bestiario/${entry.id}`}
                  >
                    {entry.name}
                  </Link>
                  <span className="numeral hidden shrink-0 text-micro text-ink-500 sm:block">
                    {summarize(getSystem(entry.system), entry.data)}
                  </span>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remover ${entry.name}`}
                    className="relative z-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    onClick={() => {
                      setCreatureIds((current) =>
                        current.filter((value) => value !== entry.id),
                      );
                      setDirty(true);
                    }}
                  >
                    <LuTrash2 size={14} />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}

          {available.length > 0 ? (
            <NativeSelect
              value=""
              aria-label="Adicionar criatura"
              className="max-w-xs"
              onChange={(event) => {
                if (!event.target.value) return;
                setCreatureIds((current) => [...current, event.target.value]);
                setDirty(true);
              }}
            >
              <option value="">Adicionar do bestiário…</option>
              {available.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </NativeSelect>
          ) : (
            <p className="text-sm text-ink-400">
              {bestiary.isSuccess && (bestiary.data?.length ?? 0) === 0
                ? "Seu bestiário ainda está vazio."
                : "Todas as criaturas do bestiário já estão nesta sessão."}
            </p>
          )}
        </Fieldset>

        <Fieldset
          title="Notas"
          note="O resumo da sessão anterior, os ganchos, o que os jogadores ainda não sabem."
        >
          <Textarea
            value={notes}
            rows={14}
            maxLength={20000}
            placeholder="Escreva aqui…"
            aria-label="Notas da mesa"
            onChange={(event) => {
              setNotes(event.target.value);
              setDirty(true);
            }}
          />
          <span className="numeral self-end text-micro text-ink-500">
            {notes.length}/20000
          </span>
        </Fieldset>

        <Fieldset title="Versão anterior">
          {previousAt ? (
            <>
              <p className="text-sm text-ink-400">
                Guardamos o estado imediatamente anterior ao último salvamento, de{" "}
                <span title={formatUpdatedAtTitle(previousAt)} className="text-ink-200">
                  {formatUpdatedAt(previousAt)}
                </span>
                . Restaurar troca o conteúdo atual da mesa por ele.
              </p>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={undo.isPending}
                  onClick={() => setUndoing(true)}
                >
                  {undo.isPending ? "Restaurando…" : "Restaurar versão anterior"}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-400">
              Ainda não existe uma versão anterior desta mesa. Ela passa a existir no
              próximo salvamento do conteúdo.
            </p>
          )}
        </Fieldset>
      </div>

      <ConfirmDialog
        open={undoing}
        onOpenChange={setUndoing}
        title="Restaurar a versão anterior?"
        description="O conteúdo atual da mesa é substituído pelo estado anterior ao último salvamento. O que está na tela agora passa a ser a versão anterior, então dá para voltar atrás."
        confirmLabel="Restaurar"
        onConfirm={() => undo.mutate()}
      />
    </Page>
  );
}
