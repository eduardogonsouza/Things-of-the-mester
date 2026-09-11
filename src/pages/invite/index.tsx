import { useEffect } from "react";
import { useParams } from "react-router-dom";
import type { UseQueryResult } from "@tanstack/react-query";
import { useAuth, type AuthStatus } from "@/components/AuthProvider";
import { CenteredCard } from "@/components/PageShell";
import { Skeleton } from "@/components/Skeleton";
import { AUTH_PANEL } from "@/components/surfaces";
import { forgetPendingInvite, rememberPendingInvite } from "@/helpers/pendingInvite";
import { useInvitePreview } from "@/hooks/memberQueries";
import { InviteAccept } from "@/pages/invite/components/InviteAccept";
import { InviteSignIn } from "@/pages/invite/components/InviteSignIn";
import { InviteUnavailable } from "@/pages/invite/components/InviteUnavailable";
import {
  CLOSED_INVITE_REASON,
  describePreviewFailure,
  type UnavailableReason,
} from "@/pages/invite/inviteReasons";
import type { InvitePreview, PendingInvitePreview } from "@/types/api";

type InviteStep =
  | { kind: "loading" }
  | { kind: "unavailable"; reason: UnavailableReason }
  | { kind: "sign-in"; invite: PendingInvitePreview }
  | { kind: "accept"; invite: PendingInvitePreview };

function resolveStep(
  preview: UseQueryResult<InvitePreview>,
  authStatus: AuthStatus,
): InviteStep {
  if (preview.isPending || authStatus === "loading") {
    return { kind: "loading" };
  }
  if (preview.isError) {
    return { kind: "unavailable", reason: describePreviewFailure(preview.error) };
  }
  if (preview.data.status !== "pending") {
    return { kind: "unavailable", reason: CLOSED_INVITE_REASON[preview.data.status] };
  }
  return authStatus === "authenticated"
    ? { kind: "accept", invite: preview.data }
    : { kind: "sign-in", invite: preview.data };
}

function InviteLoading() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <Skeleton className="h-3 w-28 rounded-sm" />
      <Skeleton className="h-7 w-3/4 rounded-sm" />
      <Skeleton className="h-3.5 w-full rounded-sm" />
      <Skeleton className="h-3.5 w-2/3 rounded-sm" />
      <span className="visually-hidden">Abrindo o convite…</span>
    </div>
  );
}

export function InvitePage() {
  const { token = "" } = useParams();
  const { status } = useAuth();
  const preview = useInvitePreview(token);
  const step = resolveStep(preview, status);

  useEffect(() => {
    if (step.kind === "sign-in") {
      rememberPendingInvite(token);
    } else if (step.kind !== "loading") {
      forgetPendingInvite();
    }
  }, [step.kind, token]);

  return (
    <CenteredCard>
      <section className={AUTH_PANEL} aria-live="polite">
        {step.kind === "loading" ? <InviteLoading /> : null}
        {step.kind === "unavailable" ? (
          <InviteUnavailable
            reason={step.reason}
            onRetry={step.reason.retryable ? () => void preview.refetch() : undefined}
          />
        ) : null}
        {step.kind === "sign-in" ? (
          <InviteSignIn token={token} invite={step.invite} />
        ) : null}
        {step.kind === "accept" ? (
          <InviteAccept token={token} invite={step.invite} />
        ) : null}
      </section>
    </CenteredCard>
  );
}
