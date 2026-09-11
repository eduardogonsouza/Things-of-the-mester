import { ApiError } from "@/api/client";
import type { ClosedInvitePreview } from "@/types/api";

export interface UnavailableReason {
  title: string;
  description: string;
  retryable: boolean;
}

export const CLOSED_INVITE_REASON: Record<
  ClosedInvitePreview["status"],
  UnavailableReason
> = {
  expired: {
    title: "Este convite expirou",
    description:
      "Convites valem por sete dias. Peça um link novo a quem mestra a campanha.",
    retryable: false,
  },
  accepted: {
    title: "Este convite já foi usado",
    description:
      "Cada link serve para uma pessoa só. Se foi você quem entrou, a campanha já está na sua lista; se não, peça um link novo.",
    retryable: false,
  },
  revoked: {
    title: "Este convite foi cancelado",
    description:
      "Quem mestra a campanha cancelou este link, ou a campanha foi apagada. Peça um link novo.",
    retryable: false,
  },
};

const MISSING_INVITE: UnavailableReason = {
  title: "Este convite não existe",
  description:
    "Confira se o link foi copiado inteiro. Se foi, peça um novo a quem mestra a campanha.",
  retryable: false,
};

export function describePreviewFailure(error: unknown): UnavailableReason {
  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
    return MISSING_INVITE;
  }

  return {
    title: "Não foi possível abrir o convite",
    description:
      error instanceof ApiError ? error.message : "Tente de novo em instantes.",
    retryable: true,
  };
}
