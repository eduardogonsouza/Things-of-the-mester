import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getCampaign } from "@/api/campaigns";
import { queryKeys } from "@/api/queryKeys";
import { Page } from "@/components/AppShell";
import { buttonVariants } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { useArchiveCharacter, useCampaignCharacters } from "@/hooks/characterQueries";
import {
  CharacterCard,
  CharacterGrid,
  NewCharacterCard,
} from "@/pages/characters/components/CharacterCard";
import type { Character } from "@/types/api";
import { LuPlus } from "react-icons/lu";

export function CampaignCharactersPage() {
  const { id = "" } = useParams();
  const campaign = useQuery({
    queryKey: queryKeys.campaigns.detail(id),
    queryFn: () => getCampaign(id),
    enabled: id.length > 0,
  });
  const characters = useCampaignCharacters(id);
  const archiveCharacter = useArchiveCharacter();
  const [archiving, setArchiving] = useState<Character | null>(null);

  const list = characters.data ?? [];
  const createTo = `/fichas/nova?campanha=${id}`;

  return (
    <Page
      title="Fichas da campanha"
      description="Os personagens vinculados a esta campanha."
      breadcrumbs={[
        { label: "Campanhas", to: "/campaigns" },
        { label: campaign.data?.name ?? "Campanha", to: `/campaigns/${id}` },
        { label: "Fichas" },
      ]}
      actions={
        <Link to={createTo} className={buttonVariants({ variant: "tally" })}>
          <LuPlus size={14} />
          Novo personagem
        </Link>
      }
    >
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
          title="Nenhuma ficha nesta campanha"
          description="Um personagem criado aqui já nasce vinculado à campanha. Uma ficha que já existe pode ser vinculada pela própria ficha."
          actions={
            <Link to={createTo} className={buttonVariants({ variant: "tally" })}>
              <LuPlus size={14} />
              Criar personagem
            </Link>
          }
        />
      ) : null}

      {characters.isSuccess && list.length > 0 ? (
        <CharacterGrid>
          {list.map((character) => (
            <CharacterCard
              key={character.id}
              character={character}
              onArchive={setArchiving}
            />
          ))}
          <NewCharacterCard to={createTo} />
        </CharacterGrid>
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
