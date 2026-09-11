import { SignInOptions } from "@/components/SignInOptions";
import { invitePath } from "@/helpers/pendingInvite";
import { InviteSummary } from "@/pages/invite/components/InviteSummary";
import type { PendingInvitePreview } from "@/types/api";

export function InviteSignIn({
  token,
  invite,
}: {
  token: string;
  invite: PendingInvitePreview;
}) {
  return (
    <>
      <InviteSummary invite={invite} />

      <div className="flex flex-col gap-4 border-t border-line-soft pt-5">
        <div className="flex flex-col gap-1.5">
          <h2 className="eyebrow text-ink-400">Entre para aceitar</h2>
          <p className="text-sm text-ink-300">
            {invite.emailHint
              ? `Use a conta ${invite.emailHint}.`
              : "Use a conta com que você vai jogar."}{" "}
            Sem conta ainda? Google e Discord criam uma na hora; pelo e-mail, use
            “Criar conta”. Em qualquer caso você volta para este convite.
          </p>
        </div>

        <SignInOptions returnTo={invitePath(token)} chooseAccount />
      </div>
    </>
  );
}
