import { Link } from "react-router-dom";
import { useAuth } from "@/components/AuthProvider";
import { Button, buttonVariants } from "@/components/Button";
import { InviteHeader } from "@/pages/invite/components/InviteHeader";
import type { UnavailableReason } from "@/pages/invite/inviteReasons";
import { LuRefreshCw } from "react-icons/lu";

export function InviteUnavailable({
  reason,
  onRetry,
}: {
  reason: UnavailableReason;
  onRetry?: () => void;
}) {
  const { status } = useAuth();
  const authenticated = status === "authenticated";

  return (
    <>
      <InviteHeader eyebrow="Convite" title={reason.title}>
        <p className="text-sm text-ink-300">{reason.description}</p>
      </InviteHeader>

      <div className="flex flex-col gap-2">
        {onRetry ? (
          <Button type="button" size="lg" onClick={onRetry}>
            <LuRefreshCw size={15} />
            Tentar novamente
          </Button>
        ) : null}
        <Link
          to={authenticated ? "/campaigns" : "/"}
          replace
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          {authenticated ? "Ir para minhas campanhas" : "Ir para a entrada"}
        </Link>
      </div>
    </>
  );
}
