import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createCreature,
  deleteCreature,
  getCreature,
  listCreatures,
  updateCreature,
} from "../../api/bestiary";
import { ApiError } from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import type { Creature } from "../../api/types";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function useCreatures() {
  return useQuery({ queryKey: queryKeys.bestiary.all, queryFn: listCreatures });
}

export function useCreature(id: string) {
  return useQuery({
    queryKey: queryKeys.bestiary.detail(id),
    queryFn: () => getCreature(id),
    enabled: id.length > 0,
  });
}

export function useCreateCreature() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createCreature,
    onSuccess: (creature) => {
      client.setQueryData<Creature[]>(queryKeys.bestiary.all, (current) =>
        current
          ? [...current, creature].sort((a, b) => a.name.localeCompare(b.name))
          : [creature],
      );
      client.setQueryData(queryKeys.bestiary.detail(creature.id), creature);
      toast.success("Criatura criada.");
    },
    onError: (error) => toast.error(describe(error, "Não foi possível criar a criatura.")),
  });
}

export function useUpdateCreature() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...input }: Partial<Creature> & { id: string }) =>
      updateCreature(id, input),
    onMutate: async ({ id, ...input }) => {
      await client.cancelQueries({ queryKey: queryKeys.bestiary.all });
      const previousList = client.getQueryData<Creature[]>(queryKeys.bestiary.all);
      const previousItem = client.getQueryData<Creature>(queryKeys.bestiary.detail(id));

      client.setQueryData<Creature[]>(queryKeys.bestiary.all, (current) =>
        current?.map((entry) => (entry.id === id ? { ...entry, ...input } : entry)),
      );
      if (previousItem) {
        client.setQueryData(queryKeys.bestiary.detail(id), {
          ...previousItem,
          ...input,
        });
      }

      return { previousList, previousItem, id };
    },
    onError: (error, _input, context) => {
      if (context?.previousList) {
        client.setQueryData(queryKeys.bestiary.all, context.previousList);
      }
      if (context?.previousItem) {
        client.setQueryData(
          queryKeys.bestiary.detail(context.id),
          context.previousItem,
        );
      }
      toast.error(describe(error, "Não foi possível salvar a criatura."));
    },
    onSettled: (_data, _error, { id }) => {
      void client.invalidateQueries({ queryKey: queryKeys.bestiary.all });
      void client.invalidateQueries({ queryKey: queryKeys.bestiary.detail(id) });
    },
  });
}

export function useDeleteCreatures() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => deleteCreature(id)));
    },
    onMutate: async (ids) => {
      await client.cancelQueries({ queryKey: queryKeys.bestiary.all });
      const previous = client.getQueryData<Creature[]>(queryKeys.bestiary.all);

      client.setQueryData<Creature[]>(queryKeys.bestiary.all, (current) =>
        current?.filter((entry) => !ids.includes(entry.id)),
      );

      return { previous };
    },
    onError: (error, _ids, context) => {
      if (context?.previous) client.setQueryData(queryKeys.bestiary.all, context.previous);
      toast.error(describe(error, "Não foi possível excluir."));
    },
    onSuccess: (_data, ids) =>
      toast.success(ids.length === 1 ? "Criatura excluída." : `${ids.length} criaturas excluídas.`),
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.bestiary.all }),
  });
}
