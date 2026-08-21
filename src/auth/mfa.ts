import type { Factor, SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseClient } from "./supabaseClient";

export interface TotpEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

export interface MfaState {
  verifiedFactors: Factor[];
  pendingFactors: Factor[];
}

const DEFAULT_FRIENDLY_NAME = "Autenticador do Mester";

export async function readMfaState(): Promise<MfaState> {
  const { data, error } = await requireSupabaseClient().auth.mfa.listFactors();
  if (error) throw error;

  const all = data?.all ?? [];
  return {
    verifiedFactors: all.filter(
      (factor) => factor.factor_type === "totp" && factor.status === "verified",
    ),
    pendingFactors: all.filter(
      (factor) =>
        factor.factor_type === "totp" && factor.status !== "verified",
    ),
  };
}

async function discardPendingFactors(supabase: SupabaseClient): Promise<void> {
  const { pendingFactors } = await readMfaState();
  await Promise.allSettled(
    pendingFactors.map((factor) =>
      supabase.auth.mfa.unenroll({ factorId: factor.id }),
    ),
  );
}

export async function startTotpEnrollment(
  friendlyName = DEFAULT_FRIENDLY_NAME,
): Promise<TotpEnrollment> {
  const supabase = requireSupabaseClient();
  await discardPendingFactors(supabase);

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName,
  });
  if (error) throw error;

  return {
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  };
}

export async function confirmTotpEnrollment(
  factorId: string,
  code: string,
): Promise<void> {
  const { error } = await requireSupabaseClient().auth.mfa.challengeAndVerify({
    factorId,
    code,
  });
  if (error) throw error;
}

export async function cancelTotpEnrollment(factorId: string): Promise<void> {
  await requireSupabaseClient()
    .auth.mfa.unenroll({ factorId })
    .catch(() => undefined);
}

export async function removeTotpFactor(factorId: string): Promise<void> {
  const { error } = await requireSupabaseClient().auth.mfa.unenroll({ factorId });
  if (error) throw error;
}
