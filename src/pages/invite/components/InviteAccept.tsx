import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "@/api/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, buttonVariants } from "@/components/Button";
import { useAcceptInvite } from "@/hooks/memberQueries";
import { InviteHeader } from "@/pages/invite/components/InviteHeader";
import { InviteSummary } from "@/pages/invite/components/InviteSummary";
import type { InviteAcceptance, PendingInvitePreview } from "@/types/api";

const REDIRECT_DELAY_MS = 1200;

function campaignPath(campaignId: string): string {
  return `/campaigns/${campaignId}`;
}

function describeAcceptFailure(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Não foi possível usar este convite.";
}

function isFinalFailure(error: unknown): boolean {
  return error instanceof ApiError && error.isClientError;
}

function Joined({ acceptance }: { acceptance: InviteAcceptance }) {
  const navigate = useNavigate();
  const destination = campaignPath(acceptance.campaignId);

  useEffect(() => {
    const timer = window.setTimeout(
      () => navigate(destination, { replace: true }),
      REDIRECT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [destination, navigate]);

  return (
    <>
      <InviteHeader
        eyebrow="Tudo certo"
        tone="signal"
        title={
          acceptance.alreadyMember
            ? "Você já está nesta campanha"
            : "Você entrou na campanha"
        }
      >
        <p className="text-sm text-ink-300">
          Abrindo a campanha. Se nada acontecer, use o botão abaixo.
        </p>
      </InviteHeader>
      <Link to={destination} replace className={buttonVariants({ size: "lg" })}>
        Abrir a campanha
      </Link>
    </>
  );
}

export function InviteAccept({
  token,
  invite,
}: {
  token: string;
  invite: PendingInvitePreview;
}) {
  const { email, signOut } = useAuth();
  const acceptInvite = useAcceptInvite();
  const [switching, setSwitching] = useState(false);

  if (acceptInvite.data) {
    return <Joined acceptance={acceptInvite.data} />;
  }

  const failure = acceptInvite.error;
  const busy = acceptInvite.isPending || switching;

  function switchAccount() {
    setSwitching(true);
    void signOut({ scope: "local" });
  }

  return (
    <>
      <InviteSummary invite={invite} />

      <div className="flex items-center justify-between gap-3 rounded-lg bg-black/30 px-3.5 py-3 shadow-recess">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="eyebrow text-ink-500">Entrando como</span>
          <span className="truncate text-sm text-paper">
            {email ?? "sua conta atual"}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0"
          disabled={busy}
          onClick={switchAccount}
        >
          {switching ? "Saindo…" : "Usar outra conta"}
        </Button>
      </div>

      {failure ? (
        <p
          role="alert"
          className="rounded-md border border-alarm-500/40 bg-alarm-soft px-3 py-2 text-sm text-alarm-400"
        >
          {describeAcceptFailure(failure)}
        </p>
      ) : null}

      {isFinalFailure(failure) ? (
        <Link
          to="/campaigns"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Ir para minhas campanhas
        </Link>
      ) : (
        <Button
          type="button"
          size="lg"
          disabled={busy}
          onClick={() => acceptInvite.mutate(token)}
        >
          {acceptInvite.isPending ? "Entrando…" : "Entrar na campanha"}
        </Button>
      )}
    </>
  );
}
