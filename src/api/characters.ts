import { apiFetch } from "@/api/client";
import type { Character } from "@/types/api";
import type { CharacterData } from "@/types/character";

export interface CreateCharacterInput {
  campaignId?: string | null;
  name: string;
  playerName?: string | null;
  system?: string;
  imageAssetId?: string | null;
  data: CharacterData;
  notes?: string | null;
}

export interface UpdateCharacterInput {
  campaignId?: string | null;
  name?: string;
  playerName?: string | null;
  imageAssetId?: string | null;
  notes?: string | null;
}

export async function listCharacters(campaignId?: string): Promise<Character[]> {
  const path = campaignId
    ? `/characters?campaignId=${encodeURIComponent(campaignId)}`
    : "/characters";
  const response = await apiFetch<{ characters: Character[] }>(path);
  return response.characters;
}

export function getCharacter(id: string): Promise<Character> {
  return apiFetch<Character>(`/characters/${id}`);
}

export function createCharacter(input: CreateCharacterInput): Promise<Character> {
  return apiFetch<Character>("/characters", { method: "POST", body: input });
}

export function updateCharacter(
  id: string,
  input: UpdateCharacterInput,
): Promise<Character> {
  return apiFetch<Character>(`/characters/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export function putCharacterData(
  id: string,
  expectedRevision: number,
  data: CharacterData,
): Promise<Character> {
  return apiFetch<Character>(`/characters/${id}/data`, {
    method: "PUT",
    body: { expectedRevision, data },
  });
}

export function archiveCharacter(id: string): Promise<void> {
  return apiFetch<void>(`/characters/${id}`, { method: "DELETE" });
}

export function restoreCharacter(id: string): Promise<Character> {
  return apiFetch<Character>(`/characters/${id}/restore`, { method: "POST" });
}
