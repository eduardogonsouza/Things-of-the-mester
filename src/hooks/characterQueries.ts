import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  archiveCharacter,
  createCharacter,
  getCharacter,
  listCharacters,
  putCharacterData,
  restoreCharacter,
  updateCharacter,
  type UpdateCharacterInput,
} from "@/api/characters";
import { ApiError } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import type { Character } from "@/types/api";
import type { CharacterData } from "@/types/character";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function useCharacters() {
  return useQuery({
    queryKey: queryKeys.characters.all,
    queryFn: () => listCharacters(),
  });
}

export function useCampaignCharacters(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.characters.byCampaign(campaignId),
    queryFn: () => listCharacters(campaignId),
    enabled: campaignId.length > 0,
  });
}

export function useCharacter(id: string) {
  return useQuery({
    queryKey: queryKeys.characters.detail(id),
    queryFn: () => getCharacter(id),
    enabled: id.length > 0,
  });
}

export function useCreateCharacter() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createCharacter,
    onSuccess: (character) => {
      client.setQueryData<Character[]>(queryKeys.characters.all, (current) =>
        current ? [character, ...current] : [character],
      );
      client.setQueryData(queryKeys.characters.detail(character.id), character);
      toast.success("Personagem criado.");
    },
    onError: (error) =>
      toast.error(describe(error, "Não foi possível criar o personagem.")),
  });
}

export function useUpdateCharacter() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...input }: UpdateCharacterInput & { id: string }) =>
      updateCharacter(id, input),
    onMutate: async ({ id, ...input }) => {
      await client.cancelQueries({ queryKey: queryKeys.characters.all });
      const previousList = client.getQueryData<Character[]>(queryKeys.characters.all);
      const previousItem = client.getQueryData<Character>(
        queryKeys.characters.detail(id),
      );

      client.setQueryData<Character[]>(queryKeys.characters.all, (current) =>
        current?.map((entry) => (entry.id === id ? { ...entry, ...input } : entry)),
      );
      if (previousItem) {
        client.setQueryData(queryKeys.characters.detail(id), {
          ...previousItem,
          ...input,
        });
      }

      return { previousList, previousItem, id };
    },
    onError: (error, _input, context) => {
      if (context?.previousList) {
        client.setQueryData(queryKeys.characters.all, context.previousList);
      }
      if (context?.previousItem) {
        client.setQueryData(
          queryKeys.characters.detail(context.id),
          context.previousItem,
        );
      }
      toast.error(describe(error, "Não foi possível salvar o personagem."));
    },
    onSettled: (_data, _error, { id }) => {
      void client.invalidateQueries({ queryKey: queryKeys.characters.all });
      void client.invalidateQueries({ queryKey: queryKeys.characters.detail(id) });
    },
  });
}

export function useSaveCharacterData(id: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      expectedRevision,
      data,
    }: {
      expectedRevision: number;
      data: CharacterData;
    }) => putCharacterData(id, expectedRevision, data),
    onSuccess: (character) => {
      client.setQueryData(queryKeys.characters.detail(id), character);
      client.setQueryData<Character[]>(queryKeys.characters.all, (current) =>
        current?.map((entry) => (entry.id === id ? character : entry)),
      );
    },
    onError: (error) => {
      if (error instanceof ApiError && error.isRevisionConflict) {
        toast.error("Esta ficha mudou em outro lugar.", {
          action: {
            label: "Recarregar",
            onClick: () => {
              void client.invalidateQueries({
                queryKey: queryKeys.characters.detail(id),
              });
            },
          },
        });
        return;
      }
      toast.error(describe(error, "Não foi possível salvar a ficha."));
    },
  });
}

export function useArchiveCharacter() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: archiveCharacter,
    onMutate: async (id: string) => {
      await client.cancelQueries({ queryKey: queryKeys.characters.all });
      const previous = client.getQueryData<Character[]>(queryKeys.characters.all);

      client.setQueryData<Character[]>(queryKeys.characters.all, (current) =>
        current?.filter((entry) => entry.id !== id),
      );

      return { previous };
    },
    onError: (error, _id, context) => {
      if (context?.previous) {
        client.setQueryData(queryKeys.characters.all, context.previous);
      }
      toast.error(describe(error, "Não foi possível arquivar o personagem."));
    },
    onSuccess: () => toast.success("Personagem movido para a lixeira."),
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.characters.all }),
  });
}

export function useRestoreCharacter() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: restoreCharacter,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.characters.all });
      toast.success("Personagem restaurado.");
    },
    onError: (error) =>
      toast.error(describe(error, "Não foi possível restaurar o personagem.")),
  });
}
