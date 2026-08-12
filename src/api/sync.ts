import { apiFetch } from "./client";
import type { Tabletop, TabletopSnapshot } from "./types";

export function getSnapshot(tabletopId: string): Promise<TabletopSnapshot> {
  return apiFetch<TabletopSnapshot>(`/tabletops/${tabletopId}/snapshot`);
}

/**
 * Grava o snapshot com concorrencia otimista.
 *
 * `expectedRevision` e a revisao que o cliente acredita ser a atual, zero na
 * primeira gravacao. Se outra sessao tiver avancado a revisao, a API responde
 * 409 e nada e sobrescrito; cabe ao chamador baixar o remoto e decidir.
 */
export function putSnapshot(
  tabletopId: string,
  expectedRevision: number,
  snapshot: unknown,
): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/tabletops/${tabletopId}/snapshot`, {
    method: "PUT",
    body: { expectedRevision, snapshot },
  });
}
