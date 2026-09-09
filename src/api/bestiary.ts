import { apiFetch } from "@/api/client";
import type { Creature } from "@/types/api";

export async function listCreatures(): Promise<Creature[]> {
  const response = await apiFetch<{ creatures: Creature[] }>("/bestiary");
  return response.creatures;
}

export function getCreature(id: string): Promise<Creature> {
  return apiFetch<Creature>(`/bestiary/${id}`);
}

export function createCreature(input: {
  name: string;
  system?: string;
  imageAssetId?: string | null;
  data?: Record<string, unknown>;
  notes?: string | null;
}): Promise<Creature> {
  return apiFetch<Creature>("/bestiary", { method: "POST", body: input });
}

export function updateCreature(
  id: string,
  input: Partial<Omit<Creature, "id" | "createdAt" | "updatedAt">>,
): Promise<Creature> {
  return apiFetch<Creature>(`/bestiary/${id}`, { method: "PATCH", body: input });
}

export function deleteCreature(id: string): Promise<void> {
  return apiFetch<void>(`/bestiary/${id}`, { method: "DELETE" });
}
