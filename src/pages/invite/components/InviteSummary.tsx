import { formatUpdatedAt, formatUpdatedAtTitle } from "@/helpers/formatDate";
import { InviteHeader } from "@/pages/invite/components/InviteHeader";
import type { PendingInvitePreview } from "@/types/api";

export function InviteSummary({ invite }: { invite: PendingInvitePreview }) {
  const host = invite.invitedBy?.trim() || "Quem mestra a campanha";

  return (
    <InviteHeader eyebrow="Convite para jogar" title={invite.campaignName}>
      <p className="text-sm text-ink-300">
        {host} chamou você para esta campanha. Ao entrar, você passa a ver a
        mesa e pode vincular uma ficha sua a ela.
      </p>
      <p
        className="numeral text-xs text-ink-400"
        title={formatUpdatedAtTitle(invite.expiresAt)}
      >
        Link expira {formatUpdatedAt(invite.expiresAt)}
        {invite.emailHint ? ` · só para ${invite.emailHint}` : ""}
      </p>
    </InviteHeader>
  );
}
