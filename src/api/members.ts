import { apiFetch } from "@/api/client";
import type {
  CampaignInvite,
  CampaignMember,
  CampaignRole,
  InviteAcceptance,
  InvitePreview,
} from "@/types/api";

export async function listMembers(campaignId: string): Promise<CampaignMember[]> {
  const response = await apiFetch<{ members: CampaignMember[] }>(
    `/campaigns/${campaignId}/members`,
  );
  return response.members;
}

export function setMemberRole(
  campaignId: string,
  userId: string,
  role: CampaignRole,
): Promise<CampaignMember> {
  return apiFetch<CampaignMember>(`/campaigns/${campaignId}/members/${userId}`, {
    method: "PATCH",
    body: { role },
  });
}

export function removeMember(campaignId: string, userId: string): Promise<void> {
  return apiFetch<void>(`/campaigns/${campaignId}/members/${userId}`, {
    method: "DELETE",
  });
}

export async function listInvites(campaignId: string): Promise<CampaignInvite[]> {
  const response = await apiFetch<{ invites: CampaignInvite[] }>(
    `/campaigns/${campaignId}/invites`,
  );
  return response.invites;
}

export function createInvite(
  campaignId: string,
  email: string | null,
): Promise<CampaignInvite & { token: string }> {
  return apiFetch<CampaignInvite & { token: string }>(
    `/campaigns/${campaignId}/invites`,
    { method: "POST", body: { email } },
  );
}

export function revokeInvite(inviteId: string): Promise<void> {
  return apiFetch<void>(`/invites/${inviteId}`, { method: "DELETE" });
}

export function getInvitePreview(token: string): Promise<InvitePreview> {
  return apiFetch<InvitePreview>(`/invites/${encodeURIComponent(token)}`, {
    anonymous: true,
  });
}

export function acceptInvite(token: string): Promise<InviteAcceptance> {
  return apiFetch<InviteAcceptance>(
    `/invites/${encodeURIComponent(token)}/accept`,
    { method: "POST" },
  );
}
