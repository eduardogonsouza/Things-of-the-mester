import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  acceptInvite,
  createInvite,
  getInvitePreview,
  listInvites,
  listMembers,
  removeMember,
  revokeInvite,
  setMemberRole,
} from "@/api/members";
import { ApiError } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import type { CampaignMember, CampaignRole } from "@/types/api";

function describe(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function useMembers(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.campaigns.members(campaignId),
    queryFn: () => listMembers(campaignId),
    enabled: campaignId.length > 0,
    retry: false,
  });
}

export function useInvites(campaignId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.campaigns.invites(campaignId),
    queryFn: () => listInvites(campaignId),
    enabled: enabled && campaignId.length > 0,
    retry: false,
  });
}

export function useSetMemberRole(campaignId: string) {
  const client = useQueryClient();
  const key = queryKeys.campaigns.members(campaignId);

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: CampaignRole }) =>
      setMemberRole(campaignId, userId, role),
    onSuccess: (member) => {
      client.setQueryData<CampaignMember[]>(key, (current) =>
        current?.map((entry) =>
          entry.userId === member.userId ? { ...entry, role: member.role } : entry,
        ),
      );
      toast.success(
        member.role === "master"
          ? "Agora esta pessoa mestra a campanha."
          : "Agora esta pessoa joga na campanha.",
      );
    },
    onError: (error) =>
      toast.error(describe(error, "Não foi possível mudar o papel.")),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useRemoveMember(campaignId: string) {
  const client = useQueryClient();
  const key = queryKeys.campaigns.members(campaignId);

  return useMutation({
    mutationFn: (userId: string) => removeMember(campaignId, userId),
    onSuccess: () => toast.success("Participante removido."),
    onError: (error) =>
      toast.error(describe(error, "Não foi possível remover o participante.")),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useLeaveCampaign(campaignId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => removeMember(campaignId, userId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.campaigns.all });
      toast.success("Você saiu da campanha.");
    },
    onError: (error) => toast.error(describe(error, "Não foi possível sair.")),
  });
}

export function useCreateInvite(campaignId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (email: string | null) => createInvite(campaignId, email),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.campaigns.invites(campaignId) }),
    onError: (error) =>
      toast.error(describe(error, "Não foi possível criar o convite.")),
  });
}

export function useRevokeInvite(campaignId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: revokeInvite,
    onSuccess: () => toast.success("Convite cancelado."),
    onError: (error) =>
      toast.error(describe(error, "Não foi possível cancelar o convite.")),
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.campaigns.invites(campaignId) }),
  });
}

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: queryKeys.invites.preview(token),
    queryFn: () => getInvitePreview(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useAcceptInvite() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: acceptInvite,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.campaigns.all });
    },
  });
}
