import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError } from "../../api/client";
import {
  createObjectItem,
  createTokenItem,
  deleteObjectItem,
  deleteTokenItem,
  listObjectItems,
  listTokenItems,
  updateObjectItem,
  updateTokenItem,
} from "../../api/library";
import { queryKeys } from "../../api/queryKeys";
import type { ObjectLibraryItem, TokenLibraryItem } from "../../api/types";

export type LibraryKind = "token" | "object";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function useTokenItems() {
  return useQuery({ queryKey: queryKeys.library.tokens, queryFn: listTokenItems });
}

export function useObjectItems() {
  return useQuery({ queryKey: queryKeys.library.objects, queryFn: listObjectItems });
}

export function useTokenItem(id: string) {
  const query = useTokenItems();
  return {
    ...query,
    data: query.data?.find((item) => item.id === id) ?? null,
  };
}

export function useObjectItem(id: string) {
  const query = useObjectItems();
  return {
    ...query,
    data: query.data?.find((item) => item.id === id) ?? null,
  };
}

export function useCreateTokenItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createTokenItem,
    onSuccess: (item) => {
      client.setQueryData<TokenLibraryItem[]>(queryKeys.library.tokens, (current) =>
        current ? [...current, item].sort((a, b) => a.name.localeCompare(b.name)) : [item],
      );
      toast.success("Token adicionado.");
    },
    onError: (error) => toast.error(describe(error, "Não foi possível adicionar o token.")),
  });
}

export function useCreateObjectItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createObjectItem,
    onSuccess: (item) => {
      client.setQueryData<ObjectLibraryItem[]>(queryKeys.library.objects, (current) =>
        current ? [...current, item].sort((a, b) => a.name.localeCompare(b.name)) : [item],
      );
      toast.success("Objeto adicionado.");
    },
    onError: (error) => toast.error(describe(error, "Não foi possível adicionar o objeto.")),
  });
}

export function useUpdateTokenItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...input }: Partial<TokenLibraryItem> & { id: string }) =>
      updateTokenItem(id, input),
    onMutate: async ({ id, ...input }) => {
      await client.cancelQueries({ queryKey: queryKeys.library.tokens });
      const previous = client.getQueryData<TokenLibraryItem[]>(queryKeys.library.tokens);

      client.setQueryData<TokenLibraryItem[]>(queryKeys.library.tokens, (current) =>
        current?.map((item) => (item.id === id ? { ...item, ...input } : item)),
      );

      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) client.setQueryData(queryKeys.library.tokens, context.previous);
      toast.error(describe(error, "Não foi possível salvar o token."));
    },
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.library.tokens }),
  });
}

export function useUpdateObjectItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...input }: Partial<ObjectLibraryItem> & { id: string }) =>
      updateObjectItem(id, input),
    onMutate: async ({ id, ...input }) => {
      await client.cancelQueries({ queryKey: queryKeys.library.objects });
      const previous = client.getQueryData<ObjectLibraryItem[]>(queryKeys.library.objects);

      client.setQueryData<ObjectLibraryItem[]>(queryKeys.library.objects, (current) =>
        current?.map((item) => (item.id === id ? { ...item, ...input } : item)),
      );

      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) client.setQueryData(queryKeys.library.objects, context.previous);
      toast.error(describe(error, "Não foi possível salvar o objeto."));
    },
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.library.objects }),
  });
}

export function useDeleteLibraryItems() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ kind, ids }: { kind: LibraryKind; ids: string[] }) => {
      const remove = kind === "token" ? deleteTokenItem : deleteObjectItem;
      await Promise.all(ids.map((id) => remove(id)));
    },
    onMutate: async ({ kind, ids }) => {
      const key = kind === "token" ? queryKeys.library.tokens : queryKeys.library.objects;
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData(key);

      client.setQueryData<Array<{ id: string }>>(key, (current) =>
        current?.filter((item) => !ids.includes(item.id)),
      );

      return { previous, key };
    },
    onError: (error, _input, context) => {
      if (context?.previous) client.setQueryData(context.key, context.previous);
      toast.error(describe(error, "Não foi possível excluir."));
    },
    onSuccess: (_data, { ids }) =>
      toast.success(ids.length === 1 ? "Item excluído." : `${ids.length} itens excluídos.`),
    onSettled: (_data, _error, _input, context) => {
      if (context?.key) client.invalidateQueries({ queryKey: context.key });
    },
  });
}
