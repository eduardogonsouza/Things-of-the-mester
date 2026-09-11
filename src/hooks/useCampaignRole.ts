import { useAuth } from "@/components/AuthProvider";
import { useMembers } from "@/hooks/memberQueries";
import type { CampaignMember, CampaignRole } from "@/types/api";

export type { CampaignRole };

export interface CampaignMembership {
  role: CampaignRole | null;
  self: CampaignMember | null;
  members: CampaignMember[];
  pending: boolean;
  failed: boolean;
}

export function useCampaignMembership(campaignId: string): CampaignMembership {
  const { userId } = useAuth();
  const members = useMembers(campaignId);

  const list = members.data ?? [];
  const self = list.find((member) => member.userId === userId) ?? null;

  return {
    role: self ? self.role : null,
    self,
    members: list,
    pending: members.isPending,
    failed: members.isError,
  };
}

export function useCampaignRole(campaignId: string): CampaignRole | null {
  return useCampaignMembership(campaignId).role;
}
