import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getCampaign } from "@/api/campaigns";
import { queryKeys } from "@/api/queryKeys";
import { Page } from "@/components/AppShell";
import { Button } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { useLeaveCampaign, useRemoveMember, useSetMemberRole } from "@/hooks/memberQueries";
import { useCampaignMembership } from "@/hooks/useCampaignRole";
import { InvitePanel } from "@/pages/campaign-players/components/InvitePanel";
import { RosterRow } from "@/pages/campaign-players/components/RosterRow";
import type { CampaignMember, CampaignRole } from "@/types/api";
import { LuLogOut } from "react-icons/lu";

interface RoleChange {
  member: CampaignMember;
  role: CampaignRole;
}

export function CampaignPlayersPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const campaign = useQuery({
    queryKey: queryKeys.campaigns.detail(id),
    queryFn: () => getCampaign(id),
    enabled: id.length > 0,
  });

  const membership = useCampaignMembership(id);
  const setRole = useSetMemberRole(id);
  const removeMember = useRemoveMember(id);
  const leaveCampaign = useLeaveCampaign(id);

  const [promoting, setPromoting] = useState<RoleChange | null>(null);
  const [removing, setRemoving] = useState<CampaignMember | null>(null);
  const [leaving, setLeaving] = useState(false);

  const master = membership.role === "master";
  const masters = membership.members.filter((member) => member.role === "master");
  const canLeave =
    membership.self !== null &&
    !membership.self.creator &&
    (membership.self.role === "player" || masters.length > 1);

  return (
    <Page
      title="Jogadores"
      description={
        master
          ? "Quem está nesta campanha e o que cada um pode fazer nela."
          : "Quem está nesta campanha com você."
      }
      breadcrumbs={[
        { label: "Campanhas", to: "/campaigns" },
        { label: campaign.data?.name ?? "Campanha", to: `/campaigns/${id}` },
        { label: "Jogadores" },
      ]}
      actions={
        canLeave ? (
          <Button variant="outline" onClick={() => setLeaving(true)}>
            <LuLogOut size={14} />
            Sair da campanha
          </Button>
        ) : undefined
      }
    >
      {membership.pending ? <ListSkeleton rows={3} /> : null}

      {membership.failed ? (
        <ErrorState message="Não foi possível carregar quem está na campanha." />
      ) : null}

      {!membership.pending && !membership.failed ? (
        <div className="flex flex-col gap-9">
          <section className="flex flex-col gap-1.5">
            <h2 className="eyebrow flex items-center justify-between border-b border-line-soft pb-2.5 text-ink-400">
              Elenco
              <span className="numeral text-micro text-ink-400">
                {membership.members.length}
              </span>
            </h2>

            {membership.members.length === 0 ? (
              <EmptyState
                title="Ninguém nesta campanha"
                description="Nem você aparece aqui, o que costuma significar que esta campanha é de outra conta."
              />
            ) : (
              <ul className="flex list-none flex-col p-0">
                {membership.members.map((member) => (
                  <RosterRow
                    key={member.userId}
                    member={member}
                    self={member.userId === membership.self?.userId}
                    manageable={master}
                    onChangeRole={(target, role) =>
                      role === "master"
                        ? setPromoting({ member: target, role })
                        : setRole.mutate({ userId: target.userId, role })
                    }
                    onRemove={setRemoving}
                  />
                ))}
              </ul>
            )}
          </section>

          {master ? <InvitePanel campaignId={id} /> : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={promoting !== null}
        onOpenChange={(open) => setPromoting(open ? promoting : null)}
        title={`Promover ${promoting?.member.displayName?.trim() || "esta pessoa"} a mestre?`}
        confirmLabel="Promover"
        description="Um mestre pode editar a mesa, o acervo da campanha e as fichas de todos os jogadores. Você pode rebaixar depois, desde que sobre outro mestre."
        onConfirm={() => {
          if (promoting) {
            setRole.mutate({ userId: promoting.member.userId, role: promoting.role });
          }
        }}
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => setRemoving(open ? removing : null)}
        title={`Remover ${removing?.displayName?.trim() || "esta pessoa"} da campanha?`}
        confirmLabel="Remover"
        description="Ela perde o acesso à mesa. As fichas continuam sendo dela e saem da campanha junto."
        onConfirm={() => {
          if (removing) removeMember.mutate(removing.userId);
        }}
      />

      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title="Sair desta campanha?"
        confirmLabel="Sair"
        description="Você perde o acesso à mesa. Suas fichas continuam com você e saem da campanha junto."
        onConfirm={() => {
          if (membership.self) {
            leaveCampaign.mutate(membership.self.userId, {
              onSuccess: () => navigate("/campaigns", { replace: true }),
            });
          }
        }}
      />
    </Page>
  );
}
