import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Page } from "@/components/AppShell";
import { buttonVariants } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SearchBox } from "@/components/SearchBox";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { useArchiveCharacter, useCharacters } from "@/hooks/characterQueries";
import {
  CharacterCard,
  CharacterGrid,
  NewCharacterCard,
} from "@/pages/characters/components/CharacterCard";
import type { Character } from "@/types/api";
import { LuPlus } from "react-icons/lu";

export function CharactersPage() {
  const characters = useCharacters();
  const archiveCharacter = useArchiveCharacter();
  const [query, setQuery] = useState("");
  const [archiving, setArchiving] = useState<Character | null>(null);

  const list = useMemo(() => characters.data ?? [], [characters.data]);
  const normalized = query.trim().toLowerCase();
  const filtered = normalized
    ? list.filter(
        (character) =>
          character.name.toLowerCase().includes(normalized) ||
          (character.playerName ?? "").toLowerCase().includes(normalized),
      )
    : list;

  return (
    <Page
      title="Minhas fichas"
      description="Seus personagens. Uma ficha pode ficar solta ou vinculada a uma campanha."
      actions={
        <Link to="/fichas/nova" className={buttonVariants({ variant: "tally" })}>
          <LuPlus size={14} />
          Novo personagem
        </Link>
      }
    >
      {list.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox
            value={query}
            onValueChange={setQuery}
            placeholder="Buscar personagem ou jogador…"
            label="Buscar personagem ou jogador"
            className="max-w-sm"
          />
          <span className="numeral shrink-0 text-micro text-ink-400">
            {normalized
              ? `${filtered.length} de ${list.length}`
              : `${list.length} ${list.length === 1 ? "ficha" : "fichas"}`}
          </span>
        </div>
      ) : null}

      {characters.isPending ? <ListSkeleton rows={3} /> : null}

      {characters.isError ? (
        <ErrorState
          message={
            characters.error instanceof Error
              ? characters.error.message
              : "Erro desconhecido."
          }
          onRetry={() => void characters.refetch()}
        />
      ) : null}

      {characters.isSuccess && list.length === 0 ? (
        <EmptyState
          title="Nenhum personagem ainda"
          description="O assistente monta a ficha em quatro passos: atributos, origem, classe e os toques finais. Só os atributos são obrigatórios — o resto dá para deixar para depois."
          actions={
            <Link to="/fichas/nova" className={buttonVariants({ variant: "tally" })}>
              <LuPlus size={14} />
              Criar personagem
            </Link>
          }
        />
      ) : null}

      {characters.isSuccess && list.length > 0 ? (
        <div
          className={characters.isFetching ? "opacity-60 transition-opacity" : undefined}
        >
          <CharacterGrid>
            {filtered.map((character) => (
              <CharacterCard
                key={character.id}
                character={character}
                onArchive={setArchiving}
              />
            ))}
            {normalized ? null : <NewCharacterCard to="/fichas/nova" />}
          </CharacterGrid>

          {filtered.length === 0 ? (
            <p className="mt-4 text-sm text-ink-400">
              Nenhum personagem corresponde a “{query}”.
            </p>
          ) : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={archiving !== null}
        onOpenChange={(open) => setArchiving(open ? archiving : null)}
        title={`Mover "${archiving?.name ?? ""}" para a lixeira?`}
        confirmLabel="Mover"
        description="A ficha sai da lista e pode ser restaurada depois."
        onConfirm={() => {
          if (archiving) archiveCharacter.mutate(archiving.id);
        }}
      />
    </Page>
  );
}
