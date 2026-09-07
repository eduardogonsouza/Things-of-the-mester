import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError } from "../../api/client";
import {
  archiveCampaign,
  createCampaign,
  listCampaigns,
  purgeCampaign,
  restoreCampaign,
  updateCampaign,
} from "../../api/campaigns";
import {
  archiveTabletop,
  createTabletop,
  listTabletops,
  listTrashedTabletops,
  purgeTabletop,
  renameTabletop,
  restoreTabletop,
} from "../../api/tabletops";
import { queryKeys } from "../../api/queryKeys";
import type { Campaign, Tabletop } from "../../api/types";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function useCampaigns() {
  return useQuery({
    queryKey: queryKeys.campaigns.all,
    queryFn: () => listCampaigns(false),
  });
}

export function useTrash() {
  const campaigns = useQuery({
    queryKey: queryKeys.trash.campaigns,
    queryFn: () => listCampaigns(true),
  });
  const tabletops = useQuery({
    queryKey: queryKeys.trash.tabletops,
    queryFn: listTrashedTabletops,
  });

  return { campaigns, tabletops };
}

export function useTabletops(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.campaigns.tabletops(campaignId),
    queryFn: () => listTabletops(campaignId),
    enabled: campaignId.length > 0,
  });
}

export function useCreateCampaign() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createCampaign,
    onSuccess: (campaign) => {
      client.setQueryData<Campaign[]>(queryKeys.campaigns.all, (current) =>
        current ? [campaign, ...current] : [campaign],
      );
      toast.success("Campanha criada.");
    },
    onError: (error) => toast.error(describe(error, "Não foi possível criar a campanha.")),
  });
}

export function useUpdateCampaign() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; name?: string; description?: string | null }) =>
      updateCampaign(id, input),
    onMutate: async ({ id, name, description }) => {
      await client.cancelQueries({ queryKey: queryKeys.campaigns.all });
      const previous = client.getQueryData<Campaign[]>(queryKeys.campaigns.all);

      client.setQueryData<Campaign[]>(queryKeys.campaigns.all, (current) =>
        current?.map((campaign) =>
          campaign.id === id
            ? {
                ...campaign,
                name: name ?? campaign.name,
                description: description === undefined ? campaign.description : description,
              }
            : campaign,
        ),
      );

      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        client.setQueryData(queryKeys.campaigns.all, context.previous);
      }
      toast.error(describe(error, "Não foi possível salvar a campanha."));
    },
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.campaigns.all }),
  });
}

export function useArchiveCampaign() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: archiveCampaign,
    onMutate: async (id: string) => {
      await client.cancelQueries({ queryKey: queryKeys.campaigns.all });
      const previous = client.getQueryData<Campaign[]>(queryKeys.campaigns.all);

      client.setQueryData<Campaign[]>(queryKeys.campaigns.all, (current) =>
        current?.filter((campaign) => campaign.id !== id),
      );

      return { previous };
    },
    onError: (error, _id, context) => {
      if (context?.previous) {
        client.setQueryData(queryKeys.campaigns.all, context.previous);
      }
      toast.error(describe(error, "Não foi possível arquivar a campanha."));
    },
    onSuccess: () => toast.success("Campanha movida para a lixeira."),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.campaigns.all });
      void client.invalidateQueries({ queryKey: queryKeys.trash.campaigns });
    },
  });
}

export function useCreateTabletop(campaignId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => createTabletop(campaignId, { name }),
    onSuccess: (tabletop) => {
      client.setQueryData<Tabletop[]>(
        queryKeys.campaigns.tabletops(campaignId),
        (current) => (current ? [tabletop, ...current] : [tabletop]),
      );
      toast.success("Mesa criada.");
    },
    onError: (error) => toast.error(describe(error, "Não foi possível criar a mesa.")),
  });
}

export function useRenameTabletop(campaignId: string) {
  const client = useQueryClient();
  const key = queryKeys.campaigns.tabletops(campaignId);

  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameTabletop(id, name),
    onMutate: async ({ id, name }) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Tabletop[]>(key);

      client.setQueryData<Tabletop[]>(key, (current) =>
        current?.map((tabletop) => (tabletop.id === id ? { ...tabletop, name } : tabletop)),
      );

      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      toast.error(describe(error, "Não foi possível renomear a mesa."));
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useArchiveTabletop(campaignId: string) {
  const client = useQueryClient();
  const key = queryKeys.campaigns.tabletops(campaignId);

  return useMutation({
    mutationFn: archiveTabletop,
    onMutate: async (id: string) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Tabletop[]>(key);

      client.setQueryData<Tabletop[]>(key, (current) =>
        current?.filter((tabletop) => tabletop.id !== id),
      );

      return { previous };
    },
    onError: (error, _id, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      toast.error(describe(error, "Não foi possível arquivar a mesa."));
    },
    onSuccess: () => toast.success("Mesa movida para a lixeira."),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: queryKeys.trash.tabletops });
    },
  });
}

export function useRestore() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ kind, id }: { kind: "campaign" | "tabletop"; id: string }) => {
      if (kind === "campaign") await restoreCampaign(id);
      else await restoreTabletop(id);
    },
    onSuccess: (_result, { kind }) => {
      void client.invalidateQueries({ queryKey: queryKeys.campaigns.all });
      void client.invalidateQueries({ queryKey: queryKeys.trash.campaigns });
      void client.invalidateQueries({ queryKey: queryKeys.trash.tabletops });
      toast.success(kind === "campaign" ? "Campanha restaurada." : "Mesa restaurada.");
    },
    onError: (error) => toast.error(describe(error, "Não foi possível restaurar.")),
  });
}

export function usePurge() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ kind, id }: { kind: "campaign" | "tabletop"; id: string }) =>
      kind === "campaign" ? purgeCampaign(id) : purgeTabletop(id),
    onMutate: async ({ kind, id }) => {
      const key = kind === "campaign" ? queryKeys.trash.campaigns : queryKeys.trash.tabletops;
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData(key);
      client.setQueryData<Array<{ id: string }>>(key, (current) =>
        current?.filter((entry) => entry.id !== id),
      );
      return { previous, key };
    },
    onError: (error, _input, context) => {
      if (context?.previous) client.setQueryData(context.key, context.previous);
      toast.error(describe(error, "Não foi possível excluir definitivamente."));
    },
    onSuccess: () => toast.success("Excluído definitivamente."),
    onSettled: (_data, _error, _input, context) => {
      if (context?.key) void client.invalidateQueries({ queryKey: context.key });
    },
  });
}
